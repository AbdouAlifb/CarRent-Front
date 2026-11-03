/**
 * Experience booking (P6) against the LOCAL backend: departures (slots), the server quote with options,
 * participants, infants, add-ons, pickup and a free-entry grant, the free-entry request (L10 flow), the
 * reservation (one per checkout, F8), the voucher and the provider tickets.
 * Test data: `e2e/experience-fixtures.cjs` (a test activity in Essaouira and its own client).
 * Skipped unless LOCAL_API_URL is set (`LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api`).
 */
import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { ApiError } from '../api';
import type { ExperienceBookingInput, ExperienceSelection } from '../domain';
import { LOCAL_API_URL, dayFromToday, makeApi, must } from './__integration__/setup';

interface Fixture {
  activityId: string;
  publicId: string;
  options: { free: string; pickup: string; quad: string };
  places: { medina: string; diabat: string };
  email: string;
  password: string;
}

const fixtures = (...args: string[]) =>
  JSON.parse(
    execFileSync('node', ['e2e/experience-fixtures.cjs', ...args], {
      env: { ...process.env, LOCAL_API_URL },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .pop() ?? '{}',
  ) as Record<string, unknown>;

/** A create that the dummy local Stripe key turns into 502 «paiement indisponible» (the reservation exists). */
async function failedPayment(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error('expected the payment step to fail with the dummy local Stripe key');
}

describe.skipIf(!LOCAL_API_URL)('experience booking (P6, local API)', () => {
  let api: Api;
  let fx: Fixture;
  const date = dayFromToday(30);
  const contact = { firstName: 'Test', lastName: 'Expériences', email: 'p6.api@cardnd.test', phone: '+212612345678' };
  const sel = (over: Partial<ExperienceSelection> = {}): ExperienceSelection => ({
    experienceId: fx.activityId,
    date,
    packId: fx.options.free,
    adults: 2,
    children: 1,
    infants: 0,
    addonIds: [],
    ...over,
  });
  const input = (s: ExperienceSelection, over: Partial<ExperienceBookingInput> = {}): ExperienceBookingInput => ({
    selection: s,
    contact,
    answers: {},
    waiverAccepted: true,
    ages: [35, 33, 8, ...Array.from({ length: s.infants ?? 0 }, () => 1)].slice(0, s.adults + s.children + (s.infants ?? 0)),
    currency: 'MAD',
    ...over,
  });

  beforeAll(async () => {
    fx = fixtures('p6.api@cardnd.test') as unknown as Fixture;
    api = makeApi();
    await api.auth.login(fx.email, fx.password);
  });

  it('reads the activity: options with bounds, infants, pickup, free entry, questions, requirements, waiver, canonical path', async () => {
    const e = await api.experiences.get(fx.publicId);
    expect(e.id).toBe(fx.activityId);
    expect(e.publicId).toBe(fx.publicId);
    // The backend derives the slug from the title (pre-save hook): city / slug / public id.
    expect(e.path).toMatch(new RegExp(`^/activities/essaouira/medina-[a-z0-9-]+-test-p6/${fx.publicId}$`));
    expect(e.waiver).toMatchObject({ required: true, documentUrl: 'https://cardnd.com/assets/decharge-test-p6.pdf' });
    const [free, pickup, quad] = e.packs;
    expect(free).toMatchObject({ id: fx.options.free, bounds: { min: 1, max: 12, fixed: false }, infants: true });
    expect(free?.eligibility?.instructions).toMatch(/résidents/);
    expect(free?.requirements).toMatchObject({ adultCompanion: true });
    expect(pickup?.infants).toBe(false); // its price plan has no infant band
    expect(pickup?.pickup).toMatchObject({ coverage: 'place_list' });
    expect(pickup?.pickup?.places.map((p) => [p.name, p.surcharge])).toEqual([
      ['Médina · Bab Sbaa', 0],
      ['Diabat · hôtels de la plage', 50],
    ]);
    expect(pickup?.questions?.map((q) => [q.key, q.type, q.required])).toEqual([
      ['diet', 'select', true],
      ['room', 'text', false],
    ]);
    expect(pickup?.requirements).toMatchObject({ minAge: 6, adultCompanion: false });
    expect(quad?.pickup?.coverage).toBe('radius');
    expect(quad?.vehicleAllocation).toMatchObject({ peoplePerVehicle: 2, maxVehicles: 4, driverMinAge: 16 });

    // A seeded per-group option keeps its own bound (private transfer, 1 … 3 passengers).
    const list = await api.experiences.list({ city: 'Marrakech', date: null, category: 'Toutes', duration: '' });
    const transfer = await api.experiences.get(must(list.find((x) => /Transfert/.test(x.title))).id);
    expect(transfer.packs[0]?.bounds).toEqual({ min: 1, max: 3, fixed: false });
    expect(list.every((x) => x.path?.startsWith('/activities/marrakech/'))).toBe(true);
  });

  it('lists the departures of a day per option (slots, UTC days, times)', async () => {
    const slots = await api.experiences.slots(fx.activityId, date, date);
    const mine = slots.filter((s) => s.date === date);
    expect(mine.filter((s) => s.packId === fx.options.free).map((s) => s.time)).toEqual(['10:00', '15:00']);
    expect(mine.find((s) => s.packId === fx.options.pickup)).toMatchObject({ time: '09:00', seatsLeft: 40 });
    expect(slots.every((s) => s.date >= date && /^\d{2}:\d{2}$/.test(s.time))).toBe(true);
  });

  it('quotes the selection on the server: categories, infants, departure time', async () => {
    const q = await api.experiences.quote(sel({ time: '15:00', infants: 1 }));
    expect(q).toMatchObject({ total: 750, participants: 3, paymentMode: 'full', bookable: true, time: '15:00' });
    expect(q.lines.map((l) => [l.label, l.amount])).toEqual([
      ['Adultes', 600],
      ['Enfants', 150],
      ['Bébés', 0],
    ]);
    await expect(api.experiences.quote(sel({ time: '11:00' }))).rejects.toMatchObject({ code: 'invalid' });
  });

  it('quotes the pickup: a listed place and its surcharge, a radius in and out of the zone', async () => {
    const base = sel({ packId: fx.options.pickup, children: 0 });
    const none = await api.experiences.quote(base);
    expect(none).toMatchObject({ bookable: false, blockedBy: 'pickup_required', pickupRequired: true });
    const diabat = await api.experiences.quote({
      ...base,
      pickup: { placeId: fx.places.diabat, address: 'Diabat · hôtels de la plage' },
    });
    expect(diabat).toMatchObject({ bookable: true, total: 650, pickup: { covered: true, surcharge: 50 } });
    expect(diabat.lines.at(-1)).toMatchObject({ label: 'Prise en charge', amount: 50 });

    const quad = sel({ packId: fx.options.quad, children: 0 });
    const inside = await api.experiences.quote({ ...quad, pickup: { address: 'Riad, médina', lat: 31.512, lng: -9.768 } });
    expect(inside).toMatchObject({ bookable: true, pickup: { covered: true } });
    const outside = await api.experiences.quote({ ...quad, pickup: { address: 'Marrakech', lat: 31.63, lng: -7.99 } });
    expect(outside).toMatchObject({ bookable: false, pickup: { covered: false } });
  });

  it('asks for free entry, waits, gets the grant, quotes and books with it', async () => {
    const s = sel({ time: '10:00' });
    const req = await api.experienceBooking.requestEligibility({
      experienceId: fx.activityId,
      packId: fx.options.free,
      date,
      participants: { adults: 2, children: 1, infants: 0 },
      free: { adults: 0, children: 1, infants: 0 },
      proof: 'Certificat de résidence n° 42',
    });
    expect(req).toMatchObject({ status: 'pending', used: false });
    expect(await api.experienceBooking.eligibility(req.id)).toMatchObject({ status: 'pending' });
    await expect(
      api.experienceBooking.requestEligibility({
        experienceId: fx.activityId,
        packId: fx.options.free,
        date,
        participants: { adults: 2, children: 1, infants: 0 },
        free: { adults: 0, children: 2, infants: 0 },
        proof: 'x',
      }),
    ).rejects.toMatchObject({ code: 'invalid' });

    fixtures(`--approve=${req.id}`);
    expect(await api.experienceBooking.eligibility(req.id)).toMatchObject({ status: 'approved', used: false });
    const q = await api.experiences.quote({ ...s, grantId: req.id });
    expect(q.total).toBe(600);
    expect(q.lines.find((l) => /Enfants/.test(l.label))).toMatchObject({ label: 'Enfants · 1 gratuit', amount: 0 });
    // Another party with this grant is refused by the server (the grant is for this exact party).
    await expect(api.experiences.quote({ ...s, adults: 3, grantId: req.id })).rejects.toMatchObject({ code: 'invalid' });

    // Free entry needs the adult companion's age (requirements): the server checks the ages.
    const noAges = await api.bookings.createExperience(input({ ...s, grantId: req.id }, { ages: undefined })).catch((e) => e);
    expect(noAges).toBeInstanceOf(ApiError);
    expect((noAges as ApiError).message).toMatch(/conditions physiques|participant/i);

    const err = await failedPayment(api.bookings.createExperience(input({ ...s, grantId: req.id })));
    expect(err.code).toBe('unavailable');
    const id = must(err.details.reservationId);
    expect(await api.experienceBooking.eligibility(req.id)).toMatchObject({ status: 'approved', used: true });
    const b = await api.bookings.get(id);
    expect(b).toMatchObject({ kind: 'experience', status: 'pending', start: date, pickupTime: '10:00', total: 600 });
    expect(b.participants).toEqual({ adults: 2, children: 1, infants: 0 });
  });

  it('a refused request is reported as such', async () => {
    const req = await api.experienceBooking.requestEligibility({
      experienceId: fx.activityId,
      packId: fx.options.free,
      date: dayFromToday(31),
      participants: { adults: 1, children: 1, infants: 0 },
      free: { adults: 0, children: 1, infants: 0 },
      proof: 'Photo floue',
    });
    fixtures(`--reject=${req.id}`);
    expect(await api.experienceBooking.eligibility(req.id)).toMatchObject({
      status: 'rejected',
      note: 'Justificatif illisible (test)',
    });
  });

  it('books with pickup, answers, ages and the waiver; the same checkout again never books twice (F8)', async () => {
    const s = sel({
      packId: fx.options.pickup,
      date: dayFromToday(32),
      children: 0,
      pickup: { placeId: fx.places.medina, address: 'Médina · Bab Sbaa' },
    });
    const full = input(s, { answers: { diet: 'Végétarien', room: '12' }, ages: [40, 38] });
    // Server checks: the waiver, then the required answer.
    await expect(api.bookings.createExperience({ ...full, waiverAccepted: false })).rejects.toMatchObject({
      code: 'invalid',
      message: 'Acceptez la décharge du prestataire pour réserver.',
    });
    const noAnswer = await api.bookings.createExperience({ ...full, answers: {} }).catch((e) => e);
    expect((noAnswer as ApiError).message).toMatch(/Régime alimentaire/);

    const first = await failedPayment(api.bookings.createExperience(full));
    const id = must(first.details.reservationId);
    const again = await failedPayment(api.bookings.createExperience(full));
    expect(again.details.reservationId).toBe(id);
    const rows = (await api.bookings.trips()).filter((t) => t.kind === 'experience');
    expect(rows.some((t) => t.id === id)).toBe(false); // unpaid: not a trip
    const b = await api.bookings.get(id);
    expect(b).toMatchObject({ pickupTime: '09:00', total: 600, packLabel: 'Avec prise en charge' });

    // Another checkout (other answers): the unpaid one is released, a new reservation is made.
    const other = await failedPayment(api.bookings.createExperience({ ...full, answers: { diet: 'Aucun' } }));
    expect(other.details.reservationId).not.toBe(id);
  });

  it('books a self-drive quad: drivers and passengers with their ages, zone pickup', async () => {
    const s = sel({
      packId: fx.options.quad,
      date: dayFromToday(33),
      adults: 3,
      children: 0,
      pickup: { address: 'Riad, médina', lat: 31.512, lng: -9.768 },
    });
    const tooYoung = await api.bookings
      .createExperience(input(s, { ages: [15, 40, 30], vehicleAllocation: { driverAges: [15, 40], passengerAges: [30] } }))
      .catch((e) => e);
    expect((tooYoung as ApiError).message).toMatch(/conducteur/i);
    const err = await failedPayment(
      api.bookings.createExperience(
        input(s, { ages: [40, 35, 30], vehicleAllocation: { driverAges: [40, 35], passengerAges: [30] } }),
      ),
    );
    expect(err.details.reservationId).toBeTruthy();
  });

  it('confirmed booking: voucher QR and PDF, provider tickets and their resend (429 within a minute)', async () => {
    const s = sel({ date: dayFromToday(34), children: 0, time: '15:00' });
    const err = await failedPayment(api.bookings.createExperience(input(s, { ages: [30, 31] })));
    const id = must(err.details.reservationId);
    fixtures(`--confirm=${id}`, '--tickets');
    const b = await api.bookings.get(id);
    expect(b.status).toBe('confirmed');
    expect(b.voucherPdf).toBe(true);
    expect(b.ref).toMatch(/^CRD-EX-/);
    expect(b.pin).toMatch(/^\d{6}$/);
    expect(b.qrToken).toBeTruthy();
    expect(b.tickets).toMatchObject({ status: 'issued', documents: [{ title: 'Billet d’entrée (test)' }] });
    expect(b.experienceId).toBe(fx.activityId);

    const pdf = await api.trips.voucherPdf(id);
    expect(pdf.fileName).toBe(`cardnd-voucher-${b.ref}.pdf`);
    expect(pdf.blob.size).toBeGreaterThan(500);

    // The local backend has no mail transport: the first send may answer 502 after recording the attempt.
    await api.experienceBooking.resendTickets(id).catch((e: ApiError) => {
      expect(e.message).toBe('Envoi impossible pour le moment, réessayez plus tard.');
    });
    await expect(api.experienceBooking.resendTickets(id)).rejects.toMatchObject({
      message: 'Patientez une minute avant un nouvel envoi.',
    });
  });

  it('favourites: the activity wishlist toggles', async () => {
    const before = await api.favourites.ids();
    const on = await api.favourites.toggle(fx.activityId);
    expect(on).toBe(!before.includes(fx.activityId));
    expect((await api.favourites.ids()).includes(fx.activityId)).toBe(on);
    expect((await api.favourites.list()).experiences.some((e) => e.id === fx.activityId)).toBe(on);
    await api.favourites.toggle(fx.activityId);
    expect((await api.favourites.ids()).includes(fx.activityId)).toBe(!on);
  });
});
