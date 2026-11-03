import { describe, expect, it } from 'vitest';
import { rentalDaysForPricing } from './rentalDays';
import { PricingError, pickLongStayDiscount, quoteReservation, splitReservationCommission } from './reservationPricing';

const ctx = {
  commissionRate: 0.15,
  longStay: { enabled: true, weeklyPct: 10, monthlyPct: 20 },
  platformMinRentalDays: 1,
  agencyDelivery: { enabled: true, price: 150 },
};
const car = { type: 'car' as const, pricePerDay: 299, basePricePerDay: 260 };

describe('rentalDaysForPricing (utiles/rentalDays.js)', () => {
  it('counts calendar days, minimum 1', () => {
    expect(rentalDaysForPricing('2027-03-01', '2027-03-04', '10:00', '10:00')).toBe(3);
    expect(rentalDaysForPricing('2027-03-01', '2027-03-01', '10:00', '10:00')).toBe(1);
  });
  it('adds a day from 2 h after the pickup time', () => {
    expect(rentalDaysForPricing('2027-03-01', '2027-03-04', '10:00', '11:59')).toBe(3);
    expect(rentalDaysForPricing('2027-03-01', '2027-03-04', '10:00', '12:00')).toBe(4);
  });
  it('is not shifted by daylight saving (calendar days)', () => {
    expect(rentalDaysForPricing('2027-03-27', '2027-03-29', '10:00', '10:00')).toBe(2);
  });
});

describe('quoteReservation', () => {
  it('prices a short car rental', () => {
    const q = quoteReservation(car, ctx, {
      startDate: '2027-03-01',
      returnDate: '2027-03-04',
      pickupTime: '10:00',
      returnTime: '10:00',
      rentalType: 'pickup',
    });
    expect(q).toMatchObject({ nights: 3, totalPrice: 897, platformFee: 117, agencyRevenue: 780, longStayPct: 0 });
  });
  it('applies the weekly discount and adds the delivery fee', () => {
    const q = quoteReservation(car, ctx, {
      startDate: '2027-03-01',
      returnDate: '2027-03-08',
      pickupTime: '10:00',
      returnTime: '10:00',
      rentalType: 'delivery',
    });
    expect(q).toMatchObject({ nights: 7, longStayPct: 10, rentalTotal: 1884, deliveryFee: 150, totalPrice: 2034 });
  });
  it('refuses a stay shorter than the minimum, with the minimum', () => {
    expect(() =>
      quoteReservation({ ...car, minRentalDays: 3 }, ctx, {
        startDate: '2027-03-01',
        returnDate: '2027-03-03',
        pickupTime: '10:00',
        returnTime: '10:00',
        rentalType: 'pickup',
      }),
    ).toThrow(PricingError);
  });
  it('refuses a return on the pickup day, like the server', () => {
    expect(() =>
      quoteReservation(car, ctx, {
        startDate: '2027-03-01',
        returnDate: '2027-03-01',
        pickupTime: '10:00',
        returnTime: '18:00',
        rentalType: 'pickup',
      }),
    ).toThrow(/returnDate must be after startDate/);
  });
});

describe('helpers', () => {
  it('picks the long-stay tier on billable days', () => {
    expect(pickLongStayDiscount(6, ctx.longStay)).toBe(0);
    expect(pickLongStayDiscount(7, ctx.longStay)).toBe(10);
    expect(pickLongStayDiscount(28, ctx.longStay)).toBe(20);
    expect(pickLongStayDiscount(28, { ...ctx.longStay, enabled: false })).toBe(0);
  });
  it('splits whole MAD, the agency net never above the rental', () => {
    expect(splitReservationCommission({ totalPrice: 898.5, deliveryFee: 0, netBaseSum: 781.3 })).toEqual({
      totalPrice: 899,
      platformFee: 118,
      agencyRevenue: 781,
    });
    expect(splitReservationCommission({ totalPrice: 6698, deliveryFee: 0, netBaseSum: 7280 }).platformFee).toBe(0);
  });
});
