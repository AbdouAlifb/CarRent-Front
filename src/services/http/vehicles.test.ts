/**
 * The vehicle side of `createHttpApi` against a scripted fetch: the search's platform blackout (API-VEH-5), the bike
 * sort on the step price (PR-07), and the quote's currency and `converted` block (PR-11) and delivery fee (PR-09).
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { VehicleFilters, VehicleSearch } from '../domain';
import { createHttpApi } from './createHttpApi';

const CAR = '64b000000000000000000001';
const ALL: VehicleFilters = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' };
const search = (over: Partial<VehicleSearch> = {}): VehicleSearch => ({
  city: 'Marrakech',
  kind: 'car',
  start: '2026-11-13',
  end: '2026-11-17',
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
  ...over,
});
const bike = (id: string, price: number, tiers: [number, number][]) => ({
  _id: id,
  brand: { _id: 'x', name: 'Moto' },
  subBrand: { _id: id, name: id },
  city: 'Marrakech',
  gearType: 'automatic',
  engineCC: 500,
  modelYear: 2024,
  pricePerDay: price,
  pricingTiers: tiers.map(([days, pricePerDay]) => ({ days, pricePerDay })),
});

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  json?: Record<string, unknown>;
}

function backend(over: Record<string, (c: Call) => unknown> = {}) {
  const calls: Call[] = [];
  const routes: Record<string, (c: Call) => unknown> = {
    'GET /api/categories': () => [],
    'GET /api/config/platform': () => ({ onlinePaymentMode: 'full', minRentalDays: 1 }),
    [`GET /api/client/cars/${CAR}`]: () => ({ _id: CAR, brand: 'Renault', subBrand: 'Clio', pricePerDay: 299, deposit: 5000, agencyId: 'a1' }),
    'GET /api/client/agencies/a1': () => ({ _id: 'a1', deliveryEnabled: true, deliveryPrice: 150 }),
    'POST /api/reservations/quote': (c) => {
      const delivery = c.json?.rentalType === 'delivery';
      const total = 1196 + (delivery ? 150 : 0);
      return {
        success: true,
        totalPrice: total,
        platformFee: 156,
        agencyRevenue: total - 156,
        deliveryFee: delivery ? 150 : 0,
        nights: 4,
        converted:
          c.json?.currency === 'EUR'
            ? { currency: 'EUR', fxRate: 0.092, fxMargin: 0, totalPrice: +(total * 0.092).toFixed(2), platformFee: +(total * 0.092).toFixed(2), remainingMad: total - 156 }
            : null,
      };
    },
    ...over,
  };
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const call: Call = {
      method,
      path: url.pathname,
      query: url.searchParams,
      json: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    };
    calls.push(call);
    const route = routes[`${method} ${url.pathname}`];
    if (!route) return Response.json({ message: 'no route' }, { status: 404 });
    return Response.json(route(call));
  }) as typeof fetch;
  return { calls, api: createHttpApi({ baseUrl: 'https://api.example.com', fetchImpl }) };
}

/** A signed-in tab (the server quote needs a token; an unexpired JWT). */
function signIn() {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  localStorage.setItem('jwt_token', `x.${payload}.y`);
  localStorage.setItem('auth_client', JSON.stringify({ _id: 'c1', email: 'a@b.c', name: 'A' }));
}
afterEach(() => {
  localStorage.clear();
});

describe('search blackout (API-VEH-5)', () => {
  const blackout = backend({
    'GET /api/client/available-cars': () => ({ cars: [], totalPages: 0, currentPage: 1, blackout: true, blackoutReason: 'Maintenance' }),
    'GET /api/client/bikes/available': () => ({ bikes: [], total: 0, blackout: true, blackoutReason: 'Maintenance' }),
  });
  it('results.page says so, for cars and motorbikes', async () => {
    expect(await blackout.api.results.page(search(), ALL, 1)).toEqual({ items: [], page: 1, totalPages: 1, blackout: true });
    expect(await blackout.api.results.page(search({ kind: 'moto' }), ALL, 1)).toEqual({
      items: [],
      page: 1,
      totalPages: 1,
      blackout: true,
    });
    // vehicles.search keeps its plain list (the alternatives sheet: the availability check reports the blackout).
    expect(await blackout.api.vehicles.search(search(), ALL)).toEqual([]);
  });
  it('an ordinary empty search is not a blackout', async () => {
    const { api } = backend({
      'GET /api/client/available-cars': () => ({ cars: [], totalPages: 0, currentPage: 1 }),
      'GET /api/client/bikes/available': () => ({ bikes: [], total: 0 }),
    });
    expect((await api.results.page(search(), ALL, 1)).blackout).toBe(false);
    expect((await api.results.page(search({ kind: 'moto' }), ALL, 1)).blackout).toBe(false);
  });
});

describe('bike sort on the step that applies (PR-07)', () => {
  it('orders by the daily price of the stay, each step from its own day count', async () => {
    const { api } = backend({
      'GET /api/client/bikes/available': () => ({
        bikes: [
          // 900 / day, 700 from 3 days.
          bike('steps', 900, [[1, 900], [3, 700]]),
          // 800 flat.
          bike('flat', 800, []),
        ],
        total: 2,
      }),
    });
    const names = async (days: number) =>
      (await api.vehicles.search(search({ kind: 'moto', end: `2026-11-${13 + days}` }), ALL)).map((v) => v.name);
    // 2 days: the 3-day step does not apply yet (the old rule took it from 2 days).
    expect(await names(2)).toEqual(['Moto flat', 'Moto steps']);
    expect(await names(3)).toEqual(['Moto steps', 'Moto flat']);
  });
});

describe('vehicle quote: currency, converted and delivery fee (PR-11, PR-09)', () => {
  it('sends the chosen currency and maps the online charge in it', async () => {
    signIn();
    const { api, calls } = backend();
    const q = await api.vehicles.quote(CAR, search({ delivery: true }), 'EUR');
    const body = calls.find((c) => c.path === '/api/reservations/quote')?.json;
    expect(body).toMatchObject({ car: CAR, rentalType: 'delivery', currency: 'EUR' });
    expect(q).toMatchObject({ isEstimate: false, total: 1346, payOnline: 1346, deliveryFee: 150 });
    expect(q.converted).toEqual({ currency: 'EUR', payOnline: 123.83, total: 123.83, fxRate: 0.092 });
  });
  it('MAD by default: no converted block; a pickup quote does not price the delivery', async () => {
    signIn();
    const { api, calls } = backend();
    const q = await api.vehicles.quote(CAR, search());
    expect(calls.find((c) => c.path === '/api/reservations/quote')?.json?.currency).toBe('MAD');
    expect(q.converted).toBeUndefined();
    expect(q.deliveryFee).toBeUndefined();
  });
  it('a guest estimate stays in MAD and still prices the delivery from the agency', async () => {
    const { api, calls } = backend();
    const q = await api.vehicles.quote(CAR, search({ delivery: true }), 'EUR');
    expect(calls.some((c) => c.path === '/api/reservations/quote')).toBe(false);
    expect(q).toMatchObject({ isEstimate: true, deliveryFee: 150 });
    expect(q.converted).toBeUndefined();
  });
});
