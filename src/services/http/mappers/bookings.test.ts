/** The vehicle quote mapping: delivery fee (PR-09) and the `converted` block (PR-11). */
import { describe, expect, it } from 'vitest';
import { ServerQuoteSchema, toQuote, toQuoteCharge } from './bookings';

const opts = {
  pickupTime: '10:00',
  returnTime: '10:00',
  freeDelivery: false,
  deposit: 5000,
  paymentMode: 'full' as const,
  longStay: { enabled: true, weeklyPct: 10, monthlyPct: 20 },
  isEstimate: false,
};

describe('delivery fee of a quote (PR-09)', () => {
  it('a delivery quote carries its fee (0 = free); a pickup quote does not price it', () => {
    const delivery = toQuote({ days: 4, totalPrice: 1346, platformFee: 156, deliveryFee: 150 }, { ...opts, delivery: true });
    expect(delivery.deliveryFee).toBe(150);
    expect(delivery.lines.at(-1)).toMatchObject({ kind: 'fee', amount: 150 });
    const free = toQuote({ days: 4, totalPrice: 1196, platformFee: 156, deliveryFee: 0 }, { ...opts, delivery: true });
    expect(free.deliveryFee).toBe(0);
    const pickup = toQuote({ days: 4, totalPrice: 1196, platformFee: 156, deliveryFee: 0 }, { ...opts, delivery: false });
    expect(pickup.deliveryFee).toBeUndefined();
  });
});

describe('converted block of the server quote (PR-11)', () => {
  // The local backend's answer to `currency: 'EUR'` (Clio, 4 days, delivery, mode full).
  const eur = ServerQuoteSchema.parse({
    success: true,
    totalPrice: 1346,
    platformFee: 156,
    agencyRevenue: 1190,
    deliveryFee: 150,
    nights: 4,
    converted: { currency: 'EUR', fxRate: 0.092, fxMargin: 0, totalPrice: 123.83, platformFee: 123.83, remainingMad: 1190 },
  });

  it('maps the online charge in the currency (its `platformFee`), never `remainingMad`', () => {
    expect(toQuoteCharge(eur.converted)).toEqual({ currency: 'EUR', payOnline: 123.83, total: 123.83, fxRate: 0.092 });
    // commission_only: only the commission (plus the FX margin) goes on the card.
    expect(
      toQuoteCharge({ currency: 'usd', fxRate: 0.1, fxMargin: 0.02, totalPrice: 134.6, platformFee: 18.32, remainingMad: 1190 }),
    ).toEqual({ currency: 'USD', payOnline: 18.32, total: 134.6, fxRate: 0.1 });
  });

  it('MAD, a failed conversion or an unknown currency give no block', () => {
    expect(toQuoteCharge(null)).toBeUndefined();
    expect(toQuoteCharge(undefined)).toBeUndefined();
    expect(toQuoteCharge({ currency: 'GBP', totalPrice: 1, platformFee: 1 })).toBeUndefined();
    expect(ServerQuoteSchema.parse({ totalPrice: 1, platformFee: 1, agencyRevenue: 0, nights: 1, converted: null }).converted).toBeNull();
  });

  it('keeps every MAD figure of the quote and adds the block', () => {
    const q = toQuote(
      { days: 4, totalPrice: 1346, platformFee: 156, deliveryFee: 150, converted: toQuoteCharge(eur.converted) },
      { ...opts, delivery: true },
    );
    expect(q).toMatchObject({ total: 1346, payOnline: 1346, payAtPickup: 0 });
    expect(q.converted).toEqual({ currency: 'EUR', payOnline: 123.83, total: 123.83, fxRate: 0.092 });
  });
});
