/**
 * The http side of P3/P4 against a scripted fetch: one reservation per booking (F7/F8: same inputs → resume,
 * changed inputs → abandon then create), the Meta event id on the booking, the currency and country posted,
 * coupons, payment config, finalize and the resume error codes.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { VehicleBookingInput } from '../domain';
import { createHttpApi } from './createHttpApi';

const CAR = '64b000000000000000000001';
interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  form?: FormData;
  json?: unknown;
}

function backend() {
  const calls: Call[] = [];
  let created = 0;
  const routes: Record<string, (c: Call) => [number, unknown]> = {
    [`GET /api/client/cars/${CAR}`]: () => [
      200,
      {
        _id: CAR,
        brand: 'Renault',
        subBrand: 'Clio',
        city: 'Marrakech',
        pricePerDay: 299,
        deposit: 5000,
        agencyId: 'a1',
      },
    ],
    'GET /api/categories': () => [200, []],
    'GET /api/client/agencies/a1': () => [404, { message: 'not found' }],
    'GET /api/config/platform': () => [200, { onlinePaymentMode: 'full', minRentalDays: 1 }],
    'POST /api/reservations/quote': () => [
      200,
      { totalPrice: 1196, platformFee: 156, agencyRevenue: 1040, deliveryFee: 0, nights: 4 },
    ],
    'POST /api/reservations': () => {
      created += 1;
      const id = `r${created}`;
      return [
        201,
        {
          success: true,
          data: { _id: id, status: 'awaiting_payment', totalPrice: 1196 },
          payment: {
            clientSecret: `pi_${id}_secret`,
            paymentIntentId: `pi_${id}`,
            zeroFee: false,
            amount: 1196,
            currency: 'mad',
          },
        },
      ];
    },
    'GET /api/stats/client/reservations': () => [
      200,
      {
        success: true,
        data: [
          {
            _id: 'r1',
            status: 'awaiting_payment',
            totalPrice: 1196,
            startDate: '2026-11-13T10:00:00.000Z',
            returnDate: '2026-11-17T10:00:00.000Z',
            pickupTime: '10:00',
            returnTime: '10:00',
          },
        ],
      },
    ],
    'PATCH /api/reservations/r1/resume-payment': () => [
      200,
      {
        success: true,
        clientSecret: 'pi_r1_secret',
        paymentIntentId: 'pi_r1',
        zeroFee: false,
        amount: 1196,
        currency: 'mad',
      },
    ],
    'PATCH /api/reservations/r1/abandon-payment': () => [200, { success: true }],
    'POST /api/payments/finalize': () => [
      200,
      { success: true, paymentStatus: 'requires_capture', authorized: true, reservationId: 'r2' },
    ],
    'GET /api/payments/config': () => [200, { configured: true, publishableKey: 'pk_test_x', currency: 'mad' }],
    'PATCH /api/reservations/old/resume-payment': () => [
      410,
      { success: false, code: 'EXPIRED_CART', message: 'Cette réservation a expiré' },
    ],
    'PATCH /api/reservations/fx/resume-payment': () => [503, { success: false, code: 'RATE_UNAVAILABLE' }],
    'GET /api/client/cars/64b000000000000000000001/check-availability': () => [
      200,
      { available: false, blackout: true },
    ],
  };
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const call: Call = {
      method,
      path: url.pathname,
      headers: (init?.headers ?? {}) as Record<string, string>,
      form: init?.body instanceof FormData ? init.body : undefined,
      json: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    if (url.pathname === '/api/coupons/check') {
      const code = url.searchParams.get('code');
      if (code === 'BIENVENUE10')
        return Response.json({ success: true, data: { code, label: 'Bienvenue', clientDiscountPct: 10 } });
      if (code === 'FULL')
        return Response.json({ success: false, message: 'Coupon usage limit reached' }, { status: 400 });
      return Response.json({ success: false, message: 'Coupon not found or expired' }, { status: 404 });
    }
    const route = routes[`${method} ${url.pathname}`];
    if (!route) return Response.json({ message: 'no route' }, { status: 404 });
    const [status, body] = route(call);
    return Response.json(body, { status });
  }) as typeof fetch;
  return {
    calls,
    fetchImpl,
    count: (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path).length,
  };
}

const input = (over: Partial<VehicleBookingInput> = {}): VehicleBookingInput => ({
  vehicleId: CAR,
  search: {
    city: 'Marrakech',
    kind: 'car',
    start: '2026-11-13',
    end: '2026-11-17',
    pickupTime: '10:00',
    returnTime: '10:00',
    delivery: false,
  },
  delivery: { enabled: false, address: '' },
  driver: {
    firstName: 'Ali',
    lastName: 'Abdou',
    email: 'ali@example.com',
    phone: '+33612345678',
    licenceYears: '5',
    country: 'France',
  },
  currency: 'EUR',
  ...over,
});

describe('payments over http', () => {
  beforeEach(() => {
    localStorage.clear();
    // A token without `exp` (never expired) and the client of the session.
    localStorage.setItem('jwt_token', 'x.e30.y');
    localStorage.setItem(
      'auth_client',
      JSON.stringify({ clientId: 'c1', clientname: 'Ali Abdou', email: 'ali@example.com' }),
    );
  });

  it('one reservation per booking: create, resume on the same inputs, abandon on changed ones (F7/F8)', async () => {
    const b = backend();
    const api = createHttpApi({ baseUrl: 'http://127.0.0.1:5055', fetchImpl: b.fetchImpl });

    const first = await api.bookings.createVehicle(input());
    expect(first.payment).toMatchObject({ clientSecret: 'pi_r1_secret', zeroFee: false, currency: 'MAD' });
    const post = b.calls.find((c) => c.method === 'POST' && c.path === '/api/reservations');
    expect(post?.form?.get('currency')).toBe('EUR');
    expect(post?.form?.get('country')).toBe('France');
    expect(post?.form?.get('phoneNumber')).toBe('+33612345678');
    expect(post?.form?.get('driverLicenceAge')).toBe('5_years_plus');
    expect(post?.form?.get('paymentMethod')).toBe('online_payment');
    expect(post?.headers['X-Meta-Event-Id']).toMatch(/^ev_/);
    expect(first.metaEventId).toBe(post?.headers['X-Meta-Event-Id']);

    const again = await api.bookings.createVehicle(input());
    expect(b.count('POST', '/api/reservations')).toBe(1);
    expect(b.count('PATCH', '/api/reservations/r1/resume-payment')).toBe(1);
    expect(b.calls.find((c) => c.path === '/api/reservations/r1/resume-payment')?.json).toEqual({ currency: 'EUR' });
    expect(again.id).toBe('r1');
    expect(again.metaEventId).toBe(first.metaEventId);

    const other = await api.bookings.createVehicle(input({ coupon: 'BIENVENUE10' }));
    expect(b.count('PATCH', '/api/reservations/r1/abandon-payment')).toBe(1);
    expect(b.count('POST', '/api/reservations')).toBe(2);
    expect(other.id).toBe('r2');
    expect(
      b.calls
        .filter((c) => c.path === '/api/reservations')
        .at(-1)
        ?.form?.get('couponCode'),
    ).toBe('BIENVENUE10');

    // Paid: the reservation is never resumed nor abandoned afterwards.
    expect(await api.payments.finalize('pi_r2')).toEqual({
      status: 'requires_capture',
      paid: true,
      reservationId: 'r2',
    });
    await api.bookings.createVehicle(input({ coupon: 'BIENVENUE10' }));
    expect(b.count('POST', '/api/reservations')).toBe(3);
    expect(b.calls.some((c) => c.path === '/api/reservations/r2/abandon-payment')).toBe(false);
    expect(b.calls.some((c) => c.path === '/api/reservations/r2/resume-payment')).toBe(false);
  });

  it('coupons: label and percentage, or a French refusal', async () => {
    const api = createHttpApi({ baseUrl: 'http://127.0.0.1:5055', fetchImpl: backend().fetchImpl });
    await expect(api.coupons.check(' bienvenue10 ')).resolves.toEqual({
      code: 'BIENVENUE10',
      label: 'Bienvenue',
      pct: 10,
    });
    await expect(api.coupons.check('NOPE')).rejects.toMatchObject({
      code: 'invalid',
      message: 'Code promo invalide ou expiré.',
    });
    await expect(api.coupons.check('FULL')).rejects.toMatchObject({
      message: 'Ce code promo a atteint sa limite d’utilisation.',
    });
    await expect(api.coupons.check('  ')).rejects.toMatchObject({ message: 'Saisissez un code promo.' });
  });

  it('payment config, resume codes and blackout', async () => {
    const api = createHttpApi({ baseUrl: 'http://127.0.0.1:5055', fetchImpl: backend().fetchImpl });
    await expect(api.payments.config()).resolves.toEqual({
      provider: 'stripe',
      publishableKey: 'pk_test_x',
      configured: true,
    });
    await expect(api.payments.resume('r1', 'MAD')).resolves.toMatchObject({ clientSecret: 'pi_r1_secret' });
    await expect(api.payments.resume('old', 'MAD')).rejects.toMatchObject({
      code: 'invalid',
      message: 'Cette réservation a expiré : refaites une réservation pour ces dates.',
      details: { serverCode: 'EXPIRED_CART', reservationId: 'old' },
    });
    await expect(api.payments.resume('fx', 'EUR')).rejects.toMatchObject({
      code: 'unavailable',
      details: { serverCode: 'RATE_UNAVAILABLE' },
    });
    await expect(api.vehicles.availability(CAR, '2026-11-13', '2026-11-17', '10:00', '10:00')).resolves.toEqual({
      available: false,
      blackout: true,
    });
  });
});
