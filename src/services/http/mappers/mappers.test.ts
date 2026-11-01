import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api';
import { createHttpClient, isFrench } from '../client';
import { isExpired } from '../session';
import { toQuote, toTrip, tripStatus, type ReservationRow } from './bookings';
import { durationLabel, expandTiers, pickSlot, seatsRemaining, slotDay } from './experiences';
import { assetUrl, VEHICLE_PLACEHOLDER } from './media';
import { refundTiers } from './refund';
import { ruleStatements, toVehicleSummary, vehicleKindOf, type VehicleRecord } from './vehicles';

const car: VehicleRecord = {
  _id: 'c1',
  brand: 'Renault',
  subBrand: 'Clio',
  city: 'Marrakech',
  category: 'Économique',
  transmission: 'Manual',
  fuelType: 'Diesel',
  seats: 5,
  pricePerDay: 299,
  deposit: 5000,
  registrationYear: 2025,
  images: [],
  freeDelivery: false,
};
const bike: VehicleRecord = {
  _id: 'b1',
  brand: { _id: 'x', name: 'Yamaha' },
  subBrand: { _id: 'y', name: 'TMAX 560', categoryName: 'Scooter' },
  city: 'Marrakech',
  gearType: 'automatic',
  engineCC: 562,
  modelYear: 2024,
  fuelType: 'essence',
  pricePerDay: 920,
  pricingTiers: [
    { days: 1, pricePerDay: 920 },
    { days: 3, pricePerDay: 805 },
  ],
  images: ['/uploads/bikes/a.png'],
};

describe('vehicle mappers', () => {
  it('decides car or bike from the document', () => {
    expect(vehicleKindOf(car)).toBe('car');
    expect(vehicleKindOf(bike)).toBe('moto');
    expect(vehicleKindOf({ engineCC: 0 })).toBe('moto');
  });
  it('maps a car and a bike', () => {
    expect(toVehicleSummary(car, '')).toMatchObject({
      name: 'Renault Clio',
      kind: 'car',
      transmission: 'Manuelle',
      year: '2025',
      image: VEHICLE_PLACEHOLDER,
    });
    expect(toVehicleSummary(bike, 'https://api.example.com')).toMatchObject({
      name: 'Yamaha TMAX 560',
      kind: 'moto',
      category: 'Scooter',
      transmission: 'Automatique',
      seats: 2,
      tierPricePerDay: 805,
      tierFromDays: 3,
      image: 'https://api.example.com/uploads/bikes/a.png',
    });
  });
  it('reads agency rules', () => {
    const r = ruleStatements([
      {
        isDefault: true,
        rules: [
          { title: 'km', value: { thresholdPerDay: 200, pricePerKm: 2 } },
          { title: 'fuel', value: true, clientOn: 'Plein à plein.' },
          { title: 'age', value: 'Âge minimum 21 ans.' },
          { title: 'off', value: false, clientOff: '' },
        ],
      },
    ]);
    expect(r.mileage).toBe('200 km / jour');
    expect(r.sentences).toHaveLength(3);
  });
});

describe('media', () => {
  it('builds asset URLs', () => {
    expect(assetUrl('https://a.b', '/static/x.jpg')).toBe('https://a.b/static/x.jpg');
    expect(assetUrl('', 'logo.png', 'agencies')).toBe('/api/uploads/agencies/logo.png');
    expect(assetUrl('https://a.b', 'https://cdn/x.png')).toBe('https://cdn/x.png');
    expect(assetUrl('https://a.b', null)).toBe('');
  });
});

describe('quote lines', () => {
  const base = {
    pickupTime: '10:00',
    returnTime: '10:00',
    freeDelivery: false,
    deposit: 5000,
    longStay: { enabled: true, weeklyPct: 10, monthlyPct: 20 },
    isEstimate: false,
  };
  it('re-derives the long-stay line and always adds up to the total', () => {
    const q = toQuote(
      { days: 7, totalPrice: 2034, platformFee: 64, deliveryFee: 150 },
      { ...base, delivery: true, paymentMode: 'full' },
    );
    expect(q.lines.map((l) => [l.kind, l.amount])).toEqual([
      ['base', 2093],
      ['discount', 209],
      ['fee', 150],
    ]);
    expect(q.longStay).toEqual({ pct: 10, amount: 209 });
    expect(q.payOnline).toBe(2034);
  });
  it('splits commission_only', () => {
    const q = toQuote(
      { days: 3, totalPrice: 897, platformFee: 117, deliveryFee: 0 },
      { ...base, delivery: false, paymentMode: 'commission_only' },
    );
    expect([q.payOnline, q.payAtPickup]).toEqual([117, 780]);
  });
});

describe('trips', () => {
  const row = (over: Partial<ReservationRow>): ReservationRow => ({
    _id: '65a0c0de0000000000000001',
    status: 'confirmed',
    car: { _id: 'c1', brand: 'Hyundai', subBrand: 'Tucson', city: 'Marrakech', images: [] },
    startDate: '2099-12-11T09:00:00.000Z',
    returnDate: '2099-12-15T09:00:00.000Z',
    pickupTime: '09:00',
    returnTime: '09:00',
    totalPrice: 2300,
    paymentMethod: 'online_payment',
    voucher: { code: 'CDN-1', pin: '123456' },
    ...over,
  });
  it('maps backend statuses to what the client sees', () => {
    expect(tripStatus(row({ status: 'broadcast' }))).toBe('pending');
    expect(tripStatus(row({ status: 'failed' }))).toBe('pending');
    expect(tripStatus(row({ status: 'declined' }))).toBe('cancelled');
    expect(tripStatus(row({ status: 'confirmed', returnDate: '2000-01-01T09:00:00.000Z' }))).toBe('completed');
  });
  it('maps a vehicle trip', () => {
    const t = toTrip(row({}), { baseUrl: '', agencies: new Map(), ratedVehicleIds: new Set() });
    expect(t).toMatchObject({
      title: 'Hyundai Tucson',
      start: '2099-12-11',
      end: '2099-12-15',
      pin: '123456',
      ref: 'CDN-1',
      vehicleId: 'c1',
    });
  });
});

describe('experiences', () => {
  it('labels durations', () => {
    expect(durationLabel(30)).toBe('30 min');
    expect(durationLabel(150)).toBe('2 h 30');
    expect(durationLabel(480)).toBe('8 h');
    expect(durationLabel(4320)).toBe('3 jours');
  });
  it('expands tier prices by party size', () => {
    expect(
      expandTiers([
        { minParticipants: 1, maxParticipants: 1, pricePerPerson: 2040 },
        { minParticipants: 2, maxParticipants: 3, pricePerPerson: 1070 },
        { minParticipants: 4, maxParticipants: null, pricePerPerson: 590 },
      ]),
    ).toEqual([2040, 1070, 1070, 590]);
  });
  it('reads slot days as the backend does (UTC date part) and their seats (capacityPolicy)', () => {
    // P6: `toDateKey` reads the stored date in UTC; a 23:00Z date is still that day for the server.
    expect(slotDay('2026-11-20T23:00:00.000Z')).toBe('2026-11-20');
    expect(slotDay('2026-11-21T00:00:00.000Z')).toBe('2026-11-21');
    const legacy = { _id: 's', date: '2026-11-20T23:00:00.000Z', startTime: '06:00', capacity: 1, participantsBooked: 0 };
    expect(seatsRemaining(legacy)).toBe(1);
    expect(seatsRemaining({ ...legacy, scheduleId: 'x' })).toBeNull();
    expect(pickSlot([legacy], '2026-11-20', undefined, 2)).toBeUndefined();
    expect(pickSlot([legacy], '2026-11-20', undefined, 1)?._id).toBe('s');
    expect(pickSlot([legacy], '2026-11-20', undefined, 1, '06:00')?._id).toBe('s');
    expect(pickSlot([legacy], '2026-11-20', undefined, 1, '10:00')).toBeUndefined();
  });
});

describe('refund tiers', () => {
  it('follows the lead time', () => {
    const now = new Date('2026-11-01T10:00:00Z');
    expect(refundTiers('2026-11-02', '10:00', now)).toHaveLength(1);
    expect(refundTiers('2026-11-04', '10:00', now)).toHaveLength(2);
    expect(refundTiers('2026-11-20', '10:00', now)).toHaveLength(3);
  });
});

describe('client and session', () => {
  it('tells French server messages from English ones', () => {
    expect(isFrench('Réservation introuvable')).toBe(true);
    expect(isFrench('Invalid credentials')).toBe(false);
  });
  it('maps statuses to codes with French messages, and refuses without a session', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ message: 'Car not found' }), { status: 404 }));
    const http = createHttpClient({ baseUrl: 'https://api.example.com', getToken: () => null, fetchImpl });
    await expect(http.get('/x', { messages: { not_found: 'Introuvable.' } })).rejects.toMatchObject({
      code: 'not_found',
      message: 'Introuvable.',
    });
    await expect(http.get('/x', { auth: 'required' })).rejects.toBeInstanceOf(ApiError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('reports a network failure', async () => {
    const http = createHttpClient({
      baseUrl: '',
      getToken: () => null,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    await expect(http.get('/x')).rejects.toMatchObject({ code: 'network' });
  });
  it('treats an expired JWT as expired', () => {
    const jwt = (exp: number) => `h.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.s`;
    expect(isExpired(jwt(Math.floor(Date.now() / 1000) - 10))).toBe(true);
    expect(isExpired(jwt(Math.floor(Date.now() / 1000) + 3600))).toBe(false);
    expect(isExpired('not-a-jwt')).toBe(true);
  });
});
