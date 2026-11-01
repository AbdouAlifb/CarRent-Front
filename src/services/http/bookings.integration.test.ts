/**
 * Bookings against the local backend: server quote vs guest estimate, booking creation with the
 * local Stripe stub (payment cannot start: the reservation id is kept and never duplicated), carts,
 * hide, cancel, trips, rating, experience quote and booking. Skipped unless LOCAL_API_URL is set.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { ApiError } from '../api';
import type { VehicleBookingInput, VehicleSearch, VehicleSummary } from '../domain';
import { CLIENT, LOCAL_API_URL, asGuest, dayFromToday, makeApi, must } from './__integration__/setup';

const ALL = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;
const search = (over: Partial<VehicleSearch> = {}): VehicleSearch => ({
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(30),
  end: dayFromToday(33),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
  ...over,
});
const driver = {
  firstName: 'Client',
  lastName: 'Test',
  email: CLIENT.email,
  phone: '+212 612345678',
  licenceYears: '5' as const,
};

async function failedPayment(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('expected the payment step to fail with the local Stripe stub');
}

describe.skipIf(!LOCAL_API_URL)('bookings (local backend)', () => {
  let api: Api;
  let cars: VehicleSummary[];
  let bikes: VehicleSummary[];
  beforeAll(async () => {
    api = makeApi();
    await api.auth.login(CLIENT.email, CLIENT.password);
    cars = await api.vehicles.search(search(), ALL);
    bikes = await api.vehicles.search(search({ kind: 'moto' }), ALL);
  });
  const car = (name: string) => must(cars.find((c) => c.name === name));

  it('the signed-in server quote equals the guest estimate (live data)', async () => {
    const cases: [string, Partial<VehicleSearch>][] = [
      ['Renault Clio', {}],
      ['Renault Clio', { end: dayFromToday(37), returnTime: '12:30' }],
      ['Dacia Jogger', { end: dayFromToday(58), delivery: true }],
      ['Volkswagen T-Roc', { end: dayFromToday(37), delivery: true }],
    ];
    for (const [name, over] of cases) {
      const s = search(over);
      const server = await api.vehicles.quote(car(name).id, s);
      const guest = await asGuest(() => api.vehicles.quote(car(name).id, s));
      expect(server.isEstimate).toBe(false);
      expect(guest.isEstimate).toBe(true);
      expect({ total: guest.total, days: guest.days, payOnline: guest.payOnline }).toEqual({
        total: server.total,
        days: server.days,
        payOnline: server.payOnline,
      });
      expect(server.lines.reduce((sum, l) => sum + (l.kind === 'discount' ? -l.amount : l.amount), 0)).toBe(
        server.total,
      );
    }
    const bike = must(bikes.find((b) => b.name === 'Yamaha TMAX 560'));
    const sb = search({ kind: 'moto', end: dayFromToday(37) });
    const bs = await api.vehicles.quote(bike.id, sb);
    const bg = await asGuest(() => api.vehicles.quote(bike.id, sb));
    expect(bg.total).toBe(bs.total);
    expect(bs.total).toBe(Math.ceil(805 * 7 * 0.9));
  });

  it('refuses a return before the pickup day', async () => {
    await expect(api.vehicles.quote(car('Renault Clio').id, search({ end: dayFromToday(30) }))).rejects.toMatchObject({
      code: 'invalid',
    });
  });

  it('booking: the payment cannot start locally → unavailable, the reservation is kept and reused on retry', async () => {
    const input: VehicleBookingInput = {
      vehicleId: car('Dacia Jogger').id,
      search: search({ start: dayFromToday(70), end: dayFromToday(73) }),
      delivery: { enabled: false, address: '' },
      driver,
    };
    const cartsBefore = (await api.bookings.carts()).length;
    const first = await failedPayment(api.bookings.createVehicle(input));
    expect(first).toBeInstanceOf(ApiError);
    expect(first.code).toBe('unavailable');
    expect(first.message).toMatch(/paiement/i);
    expect(first.details.reservationId).toMatch(/^[a-f\d]{24}$/);

    const second = await failedPayment(api.bookings.createVehicle(input));
    expect(second.details.reservationId).toBe(first.details.reservationId);
    const carts = await api.bookings.carts();
    expect(carts.length).toBe(cartsBefore + 1);
    expect(carts.find((c) => c.id === first.details.reservationId)).toMatchObject({
      vehicleId: input.vehicleId,
      start: input.search.start,
      end: input.search.end,
      city: 'Marrakech',
    });

    // Another booking: the unpaid one is abandoned (it stays a cart), a new reservation is made.
    const other = await failedPayment(
      api.bookings.createVehicle({ ...input, search: { ...input.search, end: dayFromToday(74) } }),
    );
    expect(other.details.reservationId).not.toBe(first.details.reservationId);

    // Clear both from the history (hide).
    await api.bookings.removeCart(must(first.details.reservationId));
    await api.bookings.removeCart(must(other.details.reservationId));
    expect((await api.bookings.carts()).length).toBe(cartsBefore);
  });

  it('booking a bike with delivery, then cancelling it', async () => {
    const bike = must(bikes.find((b) => b.name === 'Honda X-ADV 750'));
    const err = await failedPayment(
      api.bookings.createVehicle({
        vehicleId: bike.id,
        search: search({ kind: 'moto', start: dayFromToday(80), end: dayFromToday(82), delivery: true }),
        delivery: { enabled: true, address: 'Riad Dar Zitoun, Derb Sidi Bouloukat, Médina' },
        driver,
        coupon: undefined,
      }),
    );
    const id = must(err.details.reservationId);
    expect(id).toBeTruthy();
    await api.bookings.cancel(id);
    expect((await api.bookings.carts()).some((c) => c.id === id)).toBe(false);
  });

  it('a guest can book too (the reservation id is exposed)', async () => {
    const err = await asGuest(() =>
      failedPayment(
        api.bookings.createVehicle({
          vehicleId: car('Peugeot 208').id,
          search: search({ start: dayFromToday(90), end: dayFromToday(92) }),
          delivery: { enabled: false, address: '' },
          driver: { ...driver, email: 'invite@example.com' },
        }),
      ),
    );
    expect(err.code).toBe('unavailable');
    expect(err.details.reservationId).toBeTruthy();
  });

  it('refuses a licence under 2 years with a French message', async () => {
    await expect(
      api.bookings.createVehicle({
        vehicleId: car('Renault Clio').id,
        search: search({ start: dayFromToday(95), end: dayFromToday(97) }),
        delivery: { enabled: false, address: '' },
        driver: { ...driver, licenceYears: 'lt2' },
      }),
    ).rejects.toMatchObject({ code: 'invalid', message: 'Votre permis doit avoir au moins 2 ans pour réserver.' });
  });

  it('trips, booking detail, rating', async () => {
    const trips = await api.bookings.trips();
    const upcoming = trips.find((t) => t.ref === 'CDN-47391');
    expect(upcoming).toMatchObject({
      kind: 'vehicle',
      status: 'confirmed',
      title: 'Hyundai Tucson',
      pin: '481736',
      agency: 'Atlas Cars Marrakech',
      start: dayFromToday(40),
    });
    expect(upcoming?.vehicleId).toBeTruthy();
    const b = await api.bookings.get(must(upcoming).id);
    expect(b).toMatchObject({
      status: 'confirmed',
      pin: '481736',
      agency: 'Atlas Cars Marrakech',
      days: 4,
      total: 2300,
    });
    expect(b.driverName).toBe('Client Test');

    const done = must(trips.find((t) => t.title === 'Dacia Duster' && t.status === 'completed'));
    expect(done).toBeDefined();
    if (done.canRate) {
      await api.bookings.rate(done.id, 5);
      const again = (await api.bookings.trips()).find((t) => t.id === done.id);
      expect(again?.canRate).toBe(false);
    }
    await expect(api.bookings.get('000000000000000000000000')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('experience: server quote with an option, booking (payment stub) and cancel', async () => {
    const list = await api.experiences.list({ city: 'Marrakech', date: null, category: 'Toutes', duration: '' });
    const transfer = await api.experiences.get(must(list.find((e) => /Transfert/.test(e.title))).id);
    const date = dayFromToday(25);
    // Per-vehicle price: the minivan pack, one passenger (seeded transfer departures hold 1 seat each).
    const tq = await api.experiences.quote({
      experienceId: transfer.id,
      date,
      packId: must(transfer.packs[1]).id,
      adults: 1,
      children: 0,
      addonIds: [],
    });
    expect(tq.total).toBe(220);
    expect(tq.lines[0]).toMatchObject({ kind: 'base', amount: 220 });
    await expect(
      api.experiences.quote({
        experienceId: transfer.id,
        date,
        packId: must(transfer.packs[1]).id,
        adults: 4,
        children: 0,
        addonIds: [],
      }),
    ).rejects.toMatchObject({ code: 'invalid' });

    const agafay = await api.experiences.get(must(list.find((e) => /Agafay/.test(e.title))).id);
    const sel = {
      experienceId: agafay.id,
      date,
      packId: must(agafay.packs[1]).id,
      adults: 2,
      children: 0,
      addonIds: [],
    };
    const q = await api.experiences.quote(sel);
    expect(q.total).toBe(1400);

    const input = {
      selection: sel,
      contact: { firstName: 'Client', lastName: 'Démo', email: CLIENT.email, phone: '+212612345678' },
      answers: {},
      waiverAccepted: true,
      currency: 'MAD' as const,
    };
    const err = await failedPayment(api.bookings.createExperience(input));
    expect(err.message).toMatch(/paiement/i);
    expect(err.code).toBe('unavailable');
    const id = must(err.details.reservationId);
    expect(id).toBeTruthy();
    const b = await api.bookings.get(id);
    expect(b).toMatchObject({ kind: 'experience', status: 'pending', start: date, total: 1400, pickupTime: '14:00' });
    expect(b.participants).toEqual({ adults: 2, children: 0, infants: 0 });
    expect(b.packLabel).toBe(must(agafay.packs[1]).label);
    await api.bookings.cancel(id);

    await asGuest(() => expect(api.bookings.createExperience(input)).rejects.toMatchObject({ code: 'unauthorized' }));
  });
});
