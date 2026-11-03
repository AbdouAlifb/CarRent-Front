/**
 * Trip actions, reviews, partner status, profile photo and results paging (P5, P13, P15) against the local
 * backend. A dedicated client gets fresh fixture bookings from `e2e/account-fixtures.cjs` (the shared demo
 * account is left alone). Skipped unless LOCAL_API_URL is set.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import type { VehicleFilters, VehicleSearch } from '../domain';
import { createHttpApi } from './createHttpApi';
import { LOCAL_API_URL, asGuest, dayFromToday, installBrowserStorage, makeApi, must } from './__integration__/setup';

const EMAIL = 'p5.api@cardnd.test';
/** Its future bookings sit 150 days after the browser flows' ones (same cars, never the same days). */
const SHIFT = 150;
const BACKEND_DIR =
  [process.env.BACKEND_DIR, path.resolve(process.cwd(), '../CarRent-back'), path.resolve(process.cwd(), '../backend')].find(
    (d): d is string => !!d && fs.existsSync(path.join(d, 'package.json')),
  ) ?? '';
const DB_URL = process.env.DB_URL ?? 'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';

interface Fixtures {
  password: string;
  clientId: string;
  ids: Record<
    'cancel' | 'extend' | 'soon' | 'done' | 'cart' | 'pastCart' | 'review' | 'experienceHeld' | 'experiencePaid',
    string
  >;
}
const fixtures = (clean = false): Fixtures =>
  JSON.parse(
    execFileSync('node', ['e2e/account-fixtures.cjs', EMAIL, `--shift=${SHIFT}`, ...(clean ? ['--clean'] : [])], {
      encoding: 'utf8',
      env: { ...process.env, LOCAL_API_URL },
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .at(-1) ?? '{}',
  ) as Fixtures;

/** Sets the client's partner status in the local database (the approval is a staff action). */
async function setPartnerStatus(clientId: string, status: string) {
  const req = createRequire(path.join(BACKEND_DIR, 'package.json'));
  interface Conn {
    collection(n: string): { updateOne(q: object, u: object): Promise<unknown> };
    close(): Promise<void>;
  }
  const mongoose = req('mongoose') as {
    createConnection(url: string): { asPromise(): Promise<Conn> };
    Types: { ObjectId: new (id: string) => object };
  };
  const conn = await mongoose.createConnection(DB_URL).asPromise();
  try {
    await conn
      .collection('clients')
      .updateOne({ _id: new mongoose.Types.ObjectId(clientId) }, { $set: { partnerStatus: status } });
  } finally {
    await conn.close();
  }
}

/** A 1×1 PNG. */
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

describe.skipIf(!LOCAL_API_URL || !BACKEND_DIR)('trip actions, reviews, partner, results paging (local backend)', () => {
  let api: Api;
  let fx: Fixtures;
  beforeAll(async () => {
    fx = fixtures();
    api = makeApi();
    await api.auth.login(EMAIL, fx.password);
  });
  afterAll(() => {
    fixtures(true);
  });

  it('maps the server guards onto the trips', async () => {
    const trips = await api.bookings.trips();
    const by = (id: string) => must(trips.find((t) => t.id === id), id);
    expect(by(fx.ids.cancel)).toMatchObject({ status: 'confirmed', canCancel: true, canExtend: true, voucherPdf: true });
    expect(by(fx.ids.soon)).toMatchObject({ canCancel: true, start: dayFromToday(1) });
    expect(by(fx.ids.done)).toMatchObject({ status: 'completed', canCancel: false, canExtend: false, canRate: true });
    const carts = await api.bookings.carts();
    expect(carts.map((c) => c.id)).toEqual(expect.arrayContaining([fx.ids.cart, fx.ids.pastCart]));
    expect(must(carts.find((c) => c.id === fx.ids.pastCart)).start < dayFromToday(0)).toBe(true);
  });

  it('experience trips carry their payment (TR-09): held while the provider confirms, charged in the card’s currency', async () => {
    const trips = await api.bookings.trips();
    const by = (id: string) => must(trips.find((t) => t.id === id), id);
    expect(by(fx.ids.experienceHeld)).toMatchObject({
      kind: 'experience',
      status: 'pending',
      total: 280,
      paymentStatus: 'preauthorised',
      charged: { amount: 280, currency: 'MAD' },
    });
    expect(by(fx.ids.experiencePaid)).toMatchObject({
      kind: 'experience',
      status: 'confirmed',
      paymentStatus: 'paid',
      charged: { amount: 26.2, currency: 'EUR' },
    });
    // Vehicle trips keep their own lines.
    expect(by(fx.ids.cancel).paymentStatus).toBeUndefined();
  });

  it('cancel: the preview figure is the refund issued; then the booking is no longer cancellable', async () => {
    const preview = await api.trips.cancelPreview(fx.ids.cancel);
    expect(preview).toMatchObject({ cancellable: true, currency: 'MAD', paidOnline: 1196, released: false });
    expect(preview.refundAmount).toBeGreaterThan(0);
    expect(preview.refundAmount).toBeLessThanOrEqual(1196);

    await expect(api.trips.cancel(fx.ids.cancel, { reason: 'nope' as never })).rejects.toMatchObject({
      code: 'invalid',
    });
    const outcome = await api.trips.cancel(fx.ids.cancel, {
      reason: 'plans_changed',
      note: 'Vol annulé',
    });
    // Locally Stripe is a stub: the refund stays «pending» with the previewed amount.
    expect(outcome.released).toBe(false);
    expect(outcome.pending || outcome.refunded).toBe(true);
    expect(outcome.amount).toBe(preview.refundAmount);
    expect(await api.trips.cancelPreview(fx.ids.cancel)).toMatchObject({ cancellable: false, blocked: 'already_terminal' });
    const t = must((await api.bookings.trips()).find((x) => x.id === fx.ids.cancel));
    expect(t).toMatchObject({ status: 'cancelled', canCancel: false });
  });

  it('cancel within 48 h sends the answers', async () => {
    const outcome = await api.trips.cancel(fx.ids.soon, {
      reason: 'support_no_contact',
      alertAnswers: {
        supportReachedOut: false,
        supportReachedOutNote: 'Personne n’a appelé',
        foundCheaperCar: false,
        foundCheaperCarNote: '',
        plansChanged: true,
        plansChangedNote: '',
      },
    });
    expect(outcome.noOnlinePayment).toBe(false);
  });

  it('extension: local date sent as picked, the server prices it, one request only', async () => {
    const trip = must((await api.bookings.trips()).find((x) => x.id === fx.ids.extend));
    const returnDate = dayFromToday(65 + SHIFT);
    const ext = await api.trips.requestExtension(fx.ids.extend, {
      returnDate,
      returnTime: '12:00',
      reason: 'Vol décalé',
    });
    expect(ext).toMatchObject({ status: 'pending', returnDate, returnTime: '12:00' });
    expect(must(ext.newTotal)).toBeGreaterThan(trip.total);
    expect(must(ext.difference)).toBe(must(ext.newTotal) - trip.total);
    const after = must((await api.bookings.trips()).find((x) => x.id === fx.ids.extend));
    expect(after).toMatchObject({ canExtend: false, extension: { status: 'pending', returnDate, returnTime: '12:00' } });
    await expect(
      api.trips.requestExtension(fx.ids.extend, { returnDate: dayFromToday(66 + SHIFT), returnTime: '12:00' }),
    ).rejects.toMatchObject({ code: 'invalid', message: expect.stringMatching(/déjà demandé une extension/) });
  });

  it('voucher PDF of a confirmed booking', async () => {
    const file = await api.trips.voucherPdf(fx.ids.extend);
    expect(file.fileName).toBe('bon-reservation-CDN-P5E01.pdf');
    expect(file.blob.size).toBeGreaterThan(500);
    expect(new TextDecoder().decode((await file.blob.arrayBuffer()).slice(0, 5))).toBe('%PDF-');
    await expect(api.trips.voucherPdf('000000000000000000000000')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('rating: the home prompt finds the finished trip, the 5 criteria + comment are saved, then listed', async () => {
    expect((await api.trips.toRate())?.id).toBe(fx.ids.done);
    await expect(
      api.trips.rate(fx.ids.done, { scores: { service: 5 }, comment: '   ' }),
    ).rejects.toMatchObject({ code: 'invalid' });
    await api.trips.rate(fx.ids.done, {
      scores: { service: 5, carCondition: 4, valueForMoney: 4, carPerformance: 5, cleanliness: 5 },
      comment: 'Très bonne location.',
    });
    expect(must((await api.bookings.trips()).find((x) => x.id === fx.ids.done)).canRate).toBe(false);
    expect(await api.trips.toRate()).toBeNull();
    const reviews = await api.reviews.list();
    expect(reviews.find((r) => r.title === 'Fiat 500')).toMatchObject({
      comment: 'Très bonne location.',
      average: 4.6,
      scores: { service: 5, carCondition: 4, valueForMoney: 4, carPerformance: 5, cleanliness: 5 },
    });
  });

  it('«Mes avis»: lists and deletes the client’s reviews', async () => {
    const list = await api.reviews.list();
    expect(list.find((r) => r.id === fx.ids.review)).toMatchObject({
      title: 'Hyundai Tucson',
      agencyLine: 'Atlas Cars Marrakech · Marrakech',
      average: 4.6,
    });
    await api.reviews.remove(fx.ids.review);
    expect((await api.reviews.list()).some((r) => r.id === fx.ids.review)).toBe(false);
    await expect(api.reviews.remove(fx.ids.review)).rejects.toMatchObject({ code: 'not_found' });
    await asGuest(() => expect(api.reviews.list()).rejects.toMatchObject({ code: 'unauthorized' }));
  });

  it('carts: a past-dated cart can still be removed', async () => {
    await api.bookings.removeCart(fx.ids.pastCart);
    expect((await api.bookings.carts()).some((c) => c.id === fx.ids.pastCart)).toBe(false);
  });

  it('partner status: «Mode Agence» once approved', async () => {
    expect(await api.account.partnerStatus()).toEqual({ status: 'none', dashboardUrl: null });
    await setPartnerStatus(fx.clientId, 'approved');
    const s = await api.account.partnerStatus();
    expect(s.status).toBe('approved');
    expect(s.dashboardUrl).toMatch(/^https?:\/\/.+\/sessions\/signin$/);
    await setPartnerStatus(fx.clientId, 'none');
  });

  it('profile: photo upload and removal, date of birth, presentation', async () => {
    const picture = new File([PNG], 'photo.png', { type: 'image/png' });
    const u = await api.profile.update({ name: 'Flows Photo', dateOfBirth: '1990-05-02', bio: 'Voyageur', picture });
    expect(u).toMatchObject({ name: 'Flows Photo', dateOfBirth: '1990-05-02', bio: 'Voyageur' });
    const avatar = must(u.avatar);
    expect(avatar).toMatch(/\/uploads\/profile-pictures\/profile-\d+\.png$/);
    expect((await fetch(avatar)).status).toBe(200);
    expect((await api.auth.session())?.avatar).toBe(avatar);
    const removed = await api.profile.update({ removePicture: true, dateOfBirth: '' });
    expect(removed.avatar).toBeUndefined();
    expect(removed.dateOfBirth).toBeUndefined();
    await expect(api.profile.update({ dateOfBirth: '2999-01-01' })).rejects.toMatchObject({
      message: 'Date de naissance invalide.',
    });
    await api.profile.update({ name: 'Flows Test', bio: '' });
  });
});

describe.skipIf(!LOCAL_API_URL)('results paging (local backend)', () => {
  const search: VehicleSearch = {
    city: 'Marrakech',
    kind: 'car',
    start: dayFromToday(30),
    end: dayFromToday(33),
    pickupTime: '10:00',
    returnTime: '10:00',
    delivery: false,
  };
  const ALL: VehicleFilters = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' };
  let paged: Api;
  beforeAll(() => {
    installBrowserStorage();
    paged = createHttpApi({ baseUrl: LOCAL_API_URL, timeoutMs: 30_000, resultsPageSize: 5 });
  });

  it('pages the cars from the API, one card per model, nothing lost or repeated', async () => {
    const all = await paged.vehicles.search(search, ALL);
    const first = await paged.results.page(search, ALL, 1);
    expect(first.items).toHaveLength(5);
    expect(first.totalPages).toBe(Math.ceil(all.length / 5));
    const pages = [first];
    while (pages.length < first.totalPages) pages.push(await paged.results.page(search, ALL, pages.length + 1));
    const ids = pages.flatMap((p) => p.items.map((v) => v.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(all.map((v) => v.id).sort());
    // Ascending price from the server across pages.
    const prices = pages.flatMap((p) => p.items.map((v) => v.pricePerDay));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('filters on the server (category, transmission, free delivery); motorbikes are one page', async () => {
    const suv = await paged.results.page(search, { ...ALL, category: 'SUV / 4×4' }, 1);
    expect(suv.items.length).toBeGreaterThan(0);
    expect(suv.items.every((v) => v.category === 'SUV / 4×4')).toBe(true);
    const manual = await paged.results.page(search, { ...ALL, transmission: 'Manuelle' }, 1);
    expect(manual.items.every((v) => v.transmission.startsWith('Manuelle'))).toBe(true);
    const free = await paged.results.page(search, { ...ALL, freeDelivery: true }, 1);
    expect(free.items.every((v) => v.freeDelivery)).toBe(true);
    const motos = await paged.results.page({ ...search, kind: 'moto' }, ALL, 1);
    expect(motos).toMatchObject({ page: 1, totalPages: 1 });
    expect(motos.items.length).toBeGreaterThan(0);
  });

  it('names an experience category by id (legacy `/activities?categoryId=`)', async () => {
    const res = await fetch(`${LOCAL_API_URL}/api/categories`);
    const cats = (await res.json()) as { _id: string; name: string; type?: string }[];
    const act = must(cats.find((c) => c.type === 'activities'));
    expect(await paged.results.activityCategory(act._id)).toBe(act.name);
    expect(await paged.results.activityCategory('000000000000000000000000')).toBeNull();
  });
});
