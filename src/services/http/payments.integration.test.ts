/**
 * Payments and coupons against the local backend (P3, P4): payment config, coupon validation, the coupon
 * applied by the server at booking, and the cart resume codes. The local Stripe key is a dummy: creating a
 * payment intent answers 502, which the app reports as «paiement indisponible» while keeping the reservation.
 * Skipped unless LOCAL_API_URL is set.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import type { ApiError } from '../api';
import type { VehicleBookingInput, VehicleSearch } from '../domain';
import { CLIENT, LOCAL_API_URL, asGuest, dayFromToday, makeApi, must } from './__integration__/setup';

/** Seeded by scripts/local-backend/seed.cjs. */
const SEED = { cart: '65a0c0de0000000000000003', paid: '65a0c0de0000000000000001' };

const search = (over: Partial<VehicleSearch> = {}): VehicleSearch => ({
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(100),
  end: dayFromToday(104),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
  ...over,
});

async function rejection(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('expected a rejection');
}

describe.skipIf(!LOCAL_API_URL)('payments and coupons (local backend)', () => {
  let api: Api;
  beforeAll(async () => {
    api = makeApi();
    await api.auth.login(CLIENT.email, CLIENT.password);
  });

  it('payments.config: the publishable key and readiness', async () => {
    const cfg = await api.payments.config();
    expect(cfg.provider).toBe('stripe');
    expect(cfg.publishableKey).toMatch(/^pk_/);
    expect(cfg.configured).toBe(true);
  });

  it('coupons.check: label and percentage, or the French refusal', async () => {
    await expect(api.coupons.check(' bienvenue10 ')).resolves.toEqual({
      code: 'BIENVENUE10',
      label: 'Bienvenue',
      pct: 10,
    });
    await expect(api.coupons.check('EPUISE5')).rejects.toMatchObject({
      code: 'invalid',
      message: 'Ce code promo a atteint sa limite d’utilisation.',
    });
    await expect(api.coupons.check('INCONNU2026')).rejects.toMatchObject({
      code: 'invalid',
      message: 'Code promo invalide ou expiré.',
    });
  });

  it('the coupon is applied by the server, never in the browser (F1); a retry resumes the same reservation', async () => {
    const cars = await api.vehicles.search(search(), {
      category: 'Toutes',
      transmission: 'all',
      freeDelivery: false,
      sort: 'price-asc',
    });
    const clio = must(cars.find((c) => c.name === 'Renault Clio'));
    const quote = await api.vehicles.quote(clio.id, search());
    const input: VehicleBookingInput = {
      vehicleId: clio.id,
      search: search(),
      delivery: { enabled: false, address: '' },
      driver: {
        firstName: 'Client',
        lastName: 'Test',
        email: CLIENT.email,
        phone: '+33612345678',
        licenceYears: '5',
        country: 'France',
      },
      coupon: 'BIENVENUE10',
      currency: 'MAD',
    };
    const err = await rejection(api.bookings.createVehicle(input));
    expect(err.code).toBe('unavailable');
    const id = must(err.details.reservationId, 'reservation id');
    const cart = must(
      (await api.bookings.carts()).find((c) => c.id === id),
      'cart',
    );
    // Server formula (D6): total − round2(total / 1.15 × 10 %).
    expect(cart.total).toBeCloseTo(quote.total - Math.round((quote.total / 1.15) * 0.1 * 100) / 100, 2);
    expect(cart.total).toBeLessThan(quote.total);
    // Retrying the same booking resumes it: no second reservation.
    const again = await rejection(api.bookings.createVehicle(input));
    expect(again.details.reservationId).toBe(id);
    await api.bookings.removeCart(id);
  });

  it('payments.resume: the seeded cart, a paid reservation, an unknown one, a guest', async () => {
    // The dummy Stripe key cannot mint an intent: unavailable, the reservation kept.
    const cart = await rejection(api.payments.resume(SEED.cart, 'MAD'));
    expect(cart.code).toBe('unavailable');
    expect(cart.message).toMatch(/paiement/i);
    expect(cart.details.reservationId).toBe(SEED.cart);

    await expect(api.payments.resume(SEED.paid, 'MAD')).rejects.toMatchObject({
      code: 'invalid',
      message: 'Cette réservation est déjà payée : retrouvez-la dans Mes voyages.',
      details: { serverCode: 'ALREADY_PAID' },
    });
    await expect(api.payments.resume('000000000000000000000000', 'MAD')).rejects.toMatchObject({
      message: 'Réservation introuvable.',
    });
    await asGuest(() => expect(api.payments.resume(SEED.cart, 'MAD')).rejects.toMatchObject({ code: 'unauthorized' }));
  });

  it('payments.finalize: an unknown intent is refused by Stripe (local stub), as unavailable', async () => {
    await expect(api.payments.finalize('pi_does_not_exist')).rejects.toMatchObject({ code: 'unavailable' });
  });
});
