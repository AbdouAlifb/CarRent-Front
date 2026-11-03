/**
 * Results and pricing gaps against the local backend: the platform blackout state of the search (API-VEH-5, with
 * `e2e/blackout-fixture.cjs`: a blackout from day +500 to +530), every bike price step (PR-07), the delivery fee of a
 * delivery quote (PR-09) and the quote in the chosen currency with its `converted` block (PR-11).
 * Skipped unless LOCAL_API_URL is set (and the backend folder is found, for the fixture).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { dailyPrice } from '@/lib/pricing';
import type { Api } from '../api';
import type { VehicleSearch, VehicleSummary } from '../domain';
import { CLIENT, LOCAL_API_URL, asGuest, dayFromToday, makeApi, must } from './__integration__/setup';

const BACKEND_DIR =
  [process.env.BACKEND_DIR, path.resolve(process.cwd(), '../CarRent-back'), path.resolve(process.cwd(), '../backend')].find(
    (d): d is string => !!d && fs.existsSync(path.join(d, 'package.json')),
  ) ?? '';
const ALL = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;
const search = (over: Partial<VehicleSearch> = {}): VehicleSearch => ({
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(30),
  end: dayFromToday(34),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
  ...over,
});
/** Inside the fixture's blackout window (+500 → +530). */
const blackoutDates = { start: dayFromToday(505), end: dayFromToday(508) };

describe.skipIf(!LOCAL_API_URL || !BACKEND_DIR)('results and pricing gaps (local backend)', () => {
  let api: Api;
  let cars: VehicleSummary[];
  beforeAll(async () => {
    execFileSync('node', ['e2e/blackout-fixture.cjs'], {
      env: { ...process.env, BACKEND_DIR },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    api = makeApi();
    await api.auth.login(CLIENT.email, CLIENT.password);
    cars = await api.vehicles.search(search(), ALL);
  });
  const car = (name: string) => must(cars.find((c) => c.name === name), name);

  it('a platform blackout on the dates is its own results state (API-VEH-5)', async () => {
    const page = await api.results.page(search(blackoutDates), ALL, 1);
    expect(page).toMatchObject({ items: [], blackout: true });
    const motos = await api.results.page(search({ ...blackoutDates, kind: 'moto' }), ALL, 1);
    expect(motos).toMatchObject({ items: [], blackout: true });
    // Outside the window the same search lists the fleet, and says no blackout.
    const open = await api.results.page(search(), ALL, 1);
    expect(open.blackout).toBe(false);
    expect(open.items.length).toBeGreaterThan(0);
    // The vehicle page's check agrees (Decision 40).
    expect(await api.vehicles.availability(car('Renault Clio').id, blackoutDates.start, blackoutDates.end, '10:00', '10:00')).toEqual({
      available: false,
      blackout: true,
    });
  });

  it('every bike price step is mapped, and the card price follows the server rule (PR-07)', async () => {
    const bikes = await api.vehicles.search(search({ kind: 'moto' }), ALL);
    const tmax = must(bikes.find((b) => b.name === 'Yamaha TMAX 560'));
    expect(tmax.tiers).toEqual([
      { fromDays: 1, pricePerDay: 920 },
      { fromDays: 2, pricePerDay: 805 },
    ]);
    expect([1, 2, 7].map((d) => dailyPrice(tmax, d))).toEqual([920, 805, 805]);
    // The quote charges the same step: 3 days at 805.
    const q = await api.vehicles.quote(tmax.id, search({ kind: 'moto', end: dayFromToday(33) }));
    expect(q).toMatchObject({ isEstimate: false, days: 3, total: 805 * 3 });
    expect((await api.vehicles.get(tmax.id)).tiers).toEqual(tmax.tiers);
  });

  it('a delivery quote carries its fee: agency price, or 0 with free delivery (PR-09)', async () => {
    const clio = await api.vehicles.quote(car('Renault Clio').id, search({ delivery: true }));
    expect(clio).toMatchObject({ isEstimate: false, deliveryFee: 150 });
    const troc = await api.vehicles.quote(car('Volkswagen T-Roc').id, search({ delivery: true }));
    expect(troc.deliveryFee).toBe(0);
    const pickup = await api.vehicles.quote(car('Renault Clio').id, search());
    expect(pickup.deliveryFee).toBeUndefined();
    // The guest estimate prices it the same way.
    expect((await asGuest(() => api.vehicles.quote(car('Renault Clio').id, search({ delivery: true })))).deliveryFee).toBe(150);
  });

  it('the quote asked in EUR / USD adds the online charge in it; MAD stays the reference (PR-11)', async () => {
    const id = car('Renault Clio').id;
    const s = search({ delivery: true });
    const mad = await api.vehicles.quote(id, s);
    expect(mad.converted).toBeUndefined();
    for (const currency of ['EUR', 'USD'] as const) {
      const q = await api.vehicles.quote(id, s, currency);
      // Every MAD figure is the same quote.
      expect({ total: q.total, payOnline: q.payOnline, days: q.days }).toEqual({
        total: mad.total,
        payOnline: mad.payOnline,
        days: mad.days,
      });
      const c = must(q.converted, `converted ${currency}`);
      expect(c.currency).toBe(currency);
      expect(c.fxRate).toBeGreaterThan(0);
      // Mode `full` and no local FX margin: the card is charged the whole total at the rate, to the cent.
      expect(c.payOnline).toBeCloseTo(mad.payOnline * c.fxRate, 2);
      expect(c.total).toBeCloseTo(mad.total * c.fxRate, 2);
    }
    // A guest estimate has no server rate: MAD only.
    expect((await asGuest(() => api.vehicles.quote(id, s, 'EUR'))).converted).toBeUndefined();
  });
});
