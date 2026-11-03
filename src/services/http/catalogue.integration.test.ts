/**
 * Catalogue against the local backend: config, cities, vehicles (cars and bikes), agency page, blog,
 * experiences, newsletter. Skipped unless LOCAL_API_URL is set (`LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api`).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { ApiError } from '../api';
import type { VehicleSearch } from '../domain';
import { LOCAL_API_URL, dayFromToday, makeApi, must } from './__integration__/setup';

const search = (over: Partial<VehicleSearch> = {}): VehicleSearch => ({
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(21),
  end: dayFromToday(25),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
  ...over,
});
const ALL = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;

describe.skipIf(!LOCAL_API_URL)('catalogue (local backend)', () => {
  let api: Api;
  beforeAll(() => {
    api = makeApi();
  });

  it('config: payment mode, long stay, rates, min days', async () => {
    const c = await api.config.get();
    expect(c.paymentMode).toBe('full');
    expect(c.longStay).toEqual({ weeklyPct: 10, monthlyPct: 20 });
    expect(c.rates.MAD).toBe(1);
    expect(c.rates.EUR).toBeGreaterThan(0);
    expect(c.activitiesEnabled).toBe(true);
    expect(c.minRentalDays).toBeGreaterThanOrEqual(1);
  });

  it('cities and destinations come from the fleet', async () => {
    const cars = await api.cities.vehicles('car');
    expect(cars.find((c) => c.name === 'Marrakech')?.caption).toMatch(/\d+ véhicules/);
    const bikes = await api.cities.vehicles('moto');
    expect(bikes.map((c) => c.name)).toContain('Marrakech');
    const dests = await api.cities.destinations();
    expect(dests[0]).toMatchObject({ city: 'Marrakech', code: 'RAK' });
    const exp = await api.cities.experiences();
    expect(exp.find((c) => c.name === 'Marrakech')?.caption).toMatch(/expériences/);
  });

  it('searches cars with filters and sorting', async () => {
    const all = await api.vehicles.search(search(), ALL);
    expect(all.length).toBeGreaterThanOrEqual(14);
    expect(all.every((v) => v.kind === 'car' && v.city === 'Marrakech')).toBe(true);
    const prices = all.map((v) => v.pricePerDay);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const clio = all.find((v) => v.name === 'Renault Clio');
    expect(clio).toMatchObject({
      transmission: 'Manuelle',
      fuel: 'Diesel',
      seats: 5,
      pricePerDay: 299,
      deposit: 5000,
      year: '2025',
    });

    const suvAuto = await api.vehicles.search(search(), { ...ALL, category: 'SUV / 4×4', transmission: 'Automatique' });
    expect(suvAuto.length).toBeGreaterThan(0);
    expect(suvAuto.every((v) => v.category === 'SUV / 4×4' && v.transmission === 'Automatique')).toBe(true);

    const free = await api.vehicles.search(search(), { ...ALL, freeDelivery: true });
    expect(free.map((v) => v.name).sort()).toEqual(['Cupra Formentor', 'Mercedes-Benz Classe C', 'Volkswagen T-Roc']);
  });

  it('searches bikes and reads their tier price', async () => {
    const bikes = await api.vehicles.search(search({ kind: 'moto' }), ALL);
    expect(bikes.map((b) => b.name).sort()).toEqual(['Honda Africa Twin', 'Honda X-ADV 750', 'Yamaha TMAX 560']);
    const tmax = bikes.find((b) => b.name === 'Yamaha TMAX 560');
    expect(tmax).toMatchObject({
      kind: 'moto',
      category: 'Scooter',
      pricePerDay: 920,
      tierPricePerDay: 805,
      tierFromDays: 2,
    });
  });

  it('categories, featured, detail and similar', async () => {
    const cats = await api.vehicles.categories('car', 'Marrakech');
    expect(cats.find((c) => c.category === 'Économique')).toMatchObject({ count: 4, fromPrice: 299 });
    const bikeCats = await api.vehicles.categories('moto', 'Marrakech');
    expect(bikeCats.map((c) => c.category).sort()).toEqual(['Scooter', 'Trail']);

    const featured = await api.vehicles.featured('Marrakech');
    expect(featured.length).toBe(8);

    const id = featured.find((v) => v.name === 'Renault Clio')?.id ?? must(featured[0]).id;
    const v = await api.vehicles.get(id);
    expect(v.agency.name).toBe('Atlas Cars Marrakech');
    expect(v.mileage).toBe('200 km / jour');
    expect(v.rules.length).toBeGreaterThan(0);
    expect(v.included.some((i) => i.icon === 'truck')).toBe(true);

    const similar = await api.vehicles.similar(id);
    expect(similar.length).toBe(4);
    expect(similar.some((s) => s.id === id)).toBe(false);
  });

  it('opens a bike page from a cold id (kind decided from the data)', async () => {
    const fresh = makeApi();
    const bikes = await api.vehicles.search(search({ kind: 'moto' }), ALL);
    const bike = await fresh.vehicles.get(must(bikes[0]).id);
    expect(bike.kind).toBe('moto');
    await expect(fresh.vehicles.get('000000000000000000000000')).rejects.toMatchObject({ code: 'not_found' });
    await expect(fresh.vehicles.get('not-an-id')).rejects.toBeInstanceOf(ApiError);
  });

  it('checks availability with local dates and times', async () => {
    const cars = await api.vehicles.search(search(), ALL);
    const clio = must(cars.find((v) => v.name === 'Renault Clio'));
    expect(await api.vehicles.availability(clio.id, dayFromToday(21), dayFromToday(25), '10:00', '10:00')).toEqual({
      available: true,
    });
    // The seeded confirmed trip blocks the Tucson from day 40 to day 44.
    const tucson = cars.find((v) => v.name === 'Hyundai Tucson');
    if (tucson) {
      const busy = await api.vehicles.availability(tucson.id, dayFromToday(41), dayFromToday(43), '10:00', '10:00');
      expect(busy.available).toBe(false);
    }
  });

  it('guest quote is a front-end estimate', async () => {
    const cars = await api.vehicles.search(search(), ALL);
    const clio = must(cars.find((v) => v.name === 'Renault Clio'));
    const q = await api.vehicles.quote(clio.id, search());
    expect(q).toMatchObject({ isEstimate: true, days: 4, total: 1196, payOnline: 1196, payAtPickup: 0, deposit: 5000 });
    const week = await api.vehicles.quote(clio.id, search({ end: dayFromToday(28), delivery: true }));
    expect(week.longStay).toEqual({ pct: 10, amount: 209 });
    expect(week.total).toBe(1884 + 150);
  });

  it('refund policy tiers', async () => {
    const tiers = await api.vehicles.refundPolicy(dayFromToday(21), '10:00');
    expect(tiers.length).toBe(3);
    expect(tiers[0]?.outcome).toBe('Remboursement intégral');
  });

  it('agency page by name', async () => {
    const a = await api.agencies.get('Atlas Cars Marrakech');
    expect(a).toMatchObject({ name: 'Atlas Cars Marrakech', city: 'Marrakech', verified: true });
    expect(a.vehicles.length).toBeGreaterThan(5);
    await expect(api.agencies.get('Agence inconnue')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('blog: routes not mounted → empty list, unknown post → not found', async () => {
    expect(await api.blog.list()).toEqual([]);
    await expect(api.blog.get('x')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('experiences: list, categories, detail (id and public id), days, quote', async () => {
    const list = await api.experiences.list({ city: 'Marrakech', date: null, category: 'Toutes', duration: '' });
    expect(list.length).toBe(8);
    const cats = await api.experiences.categories('Marrakech');
    expect(cats.reduce((n, c) => n + c.count, 0)).toBe(8);
    const short = await api.experiences.list({ city: 'Marrakech', date: null, category: 'Toutes', duration: 'court' });
    expect(short.every((e) => e.durationMinutes <= 60)).toBe(true);

    const agafay = must(list.find((e) => /Agafay/.test(e.title)));
    const e = await api.experiences.get(agafay.id);
    expect(e.packs.length).toBe(3);
    expect(e.pricing).toBe('per_person');
    expect(e.image).toMatch(/^http:\/\/.*\/static\/experiences\//);

    const transfer = await api.experiences.get(must(list.find((x) => /Transfert/.test(x.title))).id);
    expect(transfer).toMatchObject({ pricing: 'per_group', priceUnit: 'vehicle', fromPrice: 160 });
    const tiered = await api.experiences.get(must(list.find((x) => /Aït Ben Haddou/.test(x.title))).id);
    expect(tiered.pricing).toBe('tiered');
    expect(tiered.tiers?.slice(0, 4)).toEqual([2040, 1070, 760, 590]);

    const from = dayFromToday(20);
    const days = await api.experiences.days(agafay.id, from);
    expect(days.length).toBe(5);
    expect(days[0]?.date).toBe(from);
    expect(days.every((d) => d.available)).toBe(true);

    const q = await api.experiences.quote({
      experienceId: e.id,
      date: from,
      packId: must(e.packs[0]).id,
      adults: 2,
      children: 1,
      addonIds: [],
    });
    expect(q).toMatchObject({ total: 2760, participants: 3, paymentMode: 'full' });
    expect(q.lines.map((l) => l.label)).toEqual(['Adultes', 'Enfants']);
  });

  it('newsletter subscription is idempotent', async () => {
    const email = `news.${Date.now()}@example.com`;
    await api.newsletter.subscribe(email);
    await api.newsletter.subscribe(email);
    await expect(api.newsletter.subscribe('pas-une-adresse')).rejects.toMatchObject({ code: 'invalid' });
  });
});
