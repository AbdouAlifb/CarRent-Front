import { activityCancellationText, ReservationRowSchema, toTrip, tripExtension } from './bookings';
import { avatarUrl, toUser } from './account';
import {
  clientCancelBody,
  toCancelOutcome,
  toCancelPreview,
  toExtension,
  toPartnerStatus,
  toReview,
} from './tripActions';

const NOW = new Date('2026-11-01T12:00:00Z');
const row = (over: Record<string, unknown> = {}) =>
  ReservationRowSchema.parse({
    _id: '65a0c0de0000000000000001',
    status: 'confirmed',
    supplyType: 'car',
    car: { _id: 'car1', brand: 'Hyundai', subBrand: 'Tucson', city: 'Marrakech', images: [] },
    startDate: '2026-12-11T09:00:00.000Z',
    returnDate: '2026-12-15T09:00:00.000Z',
    pickupTime: '09:00',
    returnTime: '09:00',
    totalPrice: 2300,
    voucher: { code: 'CDN-47391', pin: '481736' },
    extensionRequested: false,
    extensionRequest: { status: '' },
    ...over,
  });
const ctx = { baseUrl: '', agencies: new Map<string, string>(), ratedVehicleIds: new Set<string>(), now: NOW };

describe('trip action flags (server guards)', () => {
  it('confirmed upcoming vehicle: cancel, extend, voucher PDF', () => {
    const t = toTrip(row(), ctx);
    expect(t).toMatchObject({ canCancel: true, canExtend: true, voucherPdf: true, extension: undefined });
  });

  it('no cancel once the start day is reached; no extension once started or already asked', () => {
    expect(toTrip(row({ startDate: '2026-11-01T18:00:00.000Z' }), ctx).canCancel).toBe(false);
    expect(toTrip(row({ startDate: '2026-11-01T18:00:00.000Z' }), ctx).canExtend).toBe(true);
    expect(toTrip(row({ startDate: '2026-11-01T08:00:00.000Z' }), ctx).canExtend).toBe(false);
    const asked = toTrip(
      row({
        extensionRequested: true,
        extensionRequest: {
          status: 'pending',
          requestedReturnDate: '2026-12-18T00:00:00.000Z',
          requestedReturnTime: '18:00',
          requestedTotalPrice: 4025,
          priceDifference: 1725,
        },
      }),
      ctx,
    );
    expect(asked.canExtend).toBe(false);
    expect(asked.extension).toEqual({
      status: 'pending',
      returnDate: '2026-12-18',
      returnTime: '18:00',
      newTotal: 4025,
      difference: 1725,
    });
  });

  it('diffusion states can be cancelled but not extended; `failed` stays cancellable (server rule)', () => {
    expect(toTrip(row({ status: 'broadcast' }), ctx)).toMatchObject({ canCancel: true, canExtend: false });
    expect(toTrip(row({ status: 'failed' }), ctx)).toMatchObject({ canCancel: true });
    expect(toTrip(row({ status: 'cancelled' }), ctx)).toMatchObject({ canCancel: false, voucherPdf: false });
    expect(toTrip(row({ status: 'completed' }), ctx)).toMatchObject({ canCancel: false, voucherPdf: true });
  });

  it('experiences: cancellable until their day, with the booking’s terms', () => {
    const act = row({
      supplyType: 'activity',
      car: null,
      activity: { _id: 'a1', title: 'Agafay', city: 'Marrakech', images: [] },
      status: 'confirmed',
      startDate: null,
      activityDetails: {
        slotDate: '2026-11-20T23:00:00.000Z',
        slotStartTime: '14:00',
        cancellationTerms: { policy: 'moderate', fullRefundHoursBefore: null },
      },
    });
    const t = toTrip(act, ctx);
    expect(t).toMatchObject({ kind: 'experience', canCancel: true, canExtend: false });
    expect(t.cancellationText).toContain('48 h');
    expect(activityCancellationText({ fullRefundHoursBefore: 72 })).toContain('72 h');
    expect(activityCancellationText(null)).toContain('prestataire');
  });

  it('experiences (TR-09): pre-authorised while held, paid once captured, with the stamped charge', () => {
    const act = (over: Record<string, unknown>) =>
      row({
        supplyType: 'activity',
        car: null,
        activity: { _id: 'a1', title: 'Ourika', city: 'Marrakech', images: [] },
        activityDetails: { slotDate: '2026-11-20T00:00:00.000Z', slotStartTime: '09:00' },
        totalPrice: 560,
        ...over,
      });
    expect(toTrip(act({ status: 'pending', payment: { status: 'requires_capture', amount: 560, currency: 'mad' } }), ctx)).toMatchObject({
      paymentStatus: 'preauthorised',
      charged: { amount: 560, currency: 'MAD' },
    });
    expect(toTrip(act({ payment: { status: 'succeeded', amount: 52.4, currency: 'eur' } }), ctx)).toMatchObject({
      paymentStatus: 'paid',
      charged: { amount: 52.4, currency: 'EUR' },
    });
    // Released hold, never paid, legacy cash rows: neither (the card shows the total only).
    for (const payment of [{ status: 'canceled', amount: 560 }, { status: 'none' }, null]) {
      const t = toTrip(act({ status: 'cancelled', payment }), ctx);
      expect([t.paymentStatus, t.charged]).toEqual([undefined, undefined]);
    }
    // Vehicles keep their own lines (pre-authorised commission), untouched.
    expect(toTrip(row({ payment: { status: 'succeeded', amount: 300, currency: 'mad' } }), ctx).paymentStatus).toBeUndefined();
  });

  it('ignores the empty extension shell the server stores', () => {
    expect(tripExtension(row())).toBeUndefined();
  });
});

describe('cancel preview and outcome', () => {
  it('maps the preview', () => {
    expect(
      toCancelPreview({
        success: true,
        data: {
          cancellable: true,
          tier: 'minus_commission',
          reason: 'inside_window',
          refundAmount: 2000,
          currency: 'mad',
          pct: 86.96,
          paidOnline: 2300,
          released: false,
          freeCancelUntil: '2026-12-07T09:00:00.000Z',
        },
      }),
    ).toEqual({
      cancellable: true,
      refundAmount: 2000,
      currency: 'MAD',
      pct: 86.96,
      paidOnline: 2300,
      released: false,
      noOnlinePayment: false,
      freeUntil: '2026-12-07T09:00:00.000Z',
    });
    expect(toCancelPreview({ data: { cancellable: false, code: 'start_date_reached' } })).toMatchObject({
      cancellable: false,
      blocked: 'start_date_reached',
    });
    expect(
      toCancelPreview({ data: { cancellable: true, reason: 'no_online_payment', refundAmount: 0 } }).noOnlinePayment,
    ).toBe(true);
  });

  it('maps the vehicle and experience refund results', () => {
    expect(toCancelOutcome({ refunded: false, released: true, amount: 0, reason: 'released_hold' })).toMatchObject({
      released: true,
      refunded: false,
      pending: false,
    });
    expect(toCancelOutcome({ refunded: false, amount: 890, pct: 76.9, status: 'pending', currency: 'MAD' })).toMatchObject(
      { pending: true, amount: 890 },
    );
    expect(toCancelOutcome({ refunded: true, amount: 120.5, pct: 100, status: 'completed', currency: 'EUR' })).toMatchObject(
      { refunded: true, currency: 'EUR' },
    );
    // Experience: {...policyResult, ...refundResult}.
    expect(toCancelOutcome({ refundPercentage: 100, amount: 1400, status: 'completed', reason: 'outside_window' })).toMatchObject(
      { refunded: true, pct: 100 },
    );
    expect(toCancelOutcome({ reason: 'no_online_payment', amount: 0 }).noOnlinePayment).toBe(true);
    expect(toCancelOutcome(null).noOnlinePayment).toBe(true);
  });

  it('sends the note only when given (≤ 500) and the answers only when asked', () => {
    expect(clientCancelBody({ reason: 'plans_changed', note: '  ' })).toEqual({ reason: 'plans_changed' });
    expect(clientCancelBody({ reason: 'other', note: 'x'.repeat(600) }).note).toHaveLength(500);
    const answers = {
      supportReachedOut: true,
      supportReachedOutNote: '',
      foundCheaperCar: false,
      foundCheaperCarNote: '',
      plansChanged: null,
      plansChangedNote: '',
    };
    expect(clientCancelBody({ reason: 'other', alertAnswers: answers }).alertAnswers).toBe(answers);
  });
});

describe('extension, reviews, partner status, profile photo', () => {
  it('keeps the picked local day in the extension answer', () => {
    expect(
      toExtension(
        { success: true, data: { extensionRequest: { requestedReturnDate: '2026-12-18T00:00:00.000Z', newTotalPrice: 4025, priceDifference: 1725 } } },
        { returnDate: '2026-12-18', returnTime: '18:00' },
      ),
    ).toEqual({ status: 'pending', returnDate: '2026-12-18', returnTime: '18:00', newTotal: 4025, difference: 1725 });
  });

  it('maps a review (brand + model, never the plate)', () => {
    const r = toReview(
      {
        _id: 'r1',
        carId: {
          _id: 'c1',
          brand: 'Dacia',
          subBrand: 'Duster',
          name: 'SEED-plate',
          city: 'Marrakech',
          images: ['/uploads/cars/duster.png'],
          agencyId: { _id: 'ag', agencyName: 'Atlas Cars Marrakech' },
        },
        service: 5,
        carCondition: 4,
        valueForMoney: 5,
        carPerformance: 4,
        cleanliness: 5,
        averageRating: 4.6,
        comment: 'Très bien',
        createdAt: '2026-11-01T07:46:44.149Z',
      },
      'http://api',
    );
    expect(r).toMatchObject({
      id: 'r1',
      vehicleId: 'c1',
      title: 'Dacia Duster',
      agencyLine: 'Atlas Cars Marrakech · Marrakech',
      average: 4.6,
      image: 'http://api/uploads/cars/duster.png',
    });
    expect(r.scores).toEqual({ service: 5, carCondition: 4, valueForMoney: 5, carPerformance: 4, cleanliness: 5 });
    expect(toReview({ _id: 'r2', carId: 'c2', comment: 'ok' }, '').title).toBe('Véhicule');
  });

  it('maps the partner status (dashboard only once approved)', () => {
    expect(toPartnerStatus({ partnerStatus: 'approved', dashboardUrl: 'https://dash.cardnd.com/sessions/signin' })).toEqual({
      status: 'approved',
      dashboardUrl: 'https://dash.cardnd.com/sessions/signin',
    });
    expect(toPartnerStatus({ partnerStatus: 'requested', dashboardUrl: 'https://x' }).dashboardUrl).toBeNull();
    expect(toPartnerStatus({ partnerStatus: 'weird' }).status).toBe('none');
    expect(toPartnerStatus({ partnerStatus: 'approved', dashboardUrl: 'undefined/sessions/signin' }).dashboardUrl).toBeNull();
  });

  it('builds the profile photo URL (IMG-4)', () => {
    expect(avatarUrl('http://api', 'profile-1.jpg')).toBe('http://api/uploads/profile-pictures/profile-1.jpg');
    expect(avatarUrl('', 'https://lh3.googleusercontent.com/x')).toBe('https://lh3.googleusercontent.com/x');
    expect(avatarUrl('', null)).toBeUndefined();
    expect(toUser({ _id: 'u', clientname: 'A', profilePicture: 'p.png', dateOfBirth: '1990-05-02T00:00:00.000Z' }, '')).toMatchObject({
      avatar: '/uploads/profile-pictures/p.png',
      dateOfBirth: '1990-05-02',
    });
    expect(toUser({ _id: 'u', clientname: 'A', profilePicture: 'p.png' }).avatar).toBeUndefined();
  });
});
