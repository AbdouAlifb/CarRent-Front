import { describe, expect, it } from 'vitest';
import { dailyPrice, tierSteps } from './dailyPrice';

/** A bike with three steps (server `pricingTiers`): 920 for 1 day, 805 from 3 days, 700 from 7 days. */
const bike = {
  pricePerDay: 920,
  tiers: [
    { fromDays: 1, pricePerDay: 920 },
    { fromDays: 3, pricePerDay: 805 },
    { fromDays: 7, pricePerDay: 700 },
  ],
};

describe('dailyPrice (PR-07: the step with the highest fromDays ≤ days, as the server)', () => {
  it('applies each step from its own day count, not from 2 days', () => {
    expect(dailyPrice(bike, 1)).toBe(920);
    expect(dailyPrice(bike, 2)).toBe(920);
    expect(dailyPrice(bike, 3)).toBe(805);
    expect(dailyPrice(bike, 6)).toBe(805);
    expect(dailyPrice(bike, 7)).toBe(700);
    expect(dailyPrice(bike, 30)).toBe(700);
  });
  it('keeps the base price below the first step, and for a step priced 0 (server `|| base`)', () => {
    expect(dailyPrice({ pricePerDay: 920, tiers: [{ fromDays: 3, pricePerDay: 805 }] }, 2)).toBe(920);
    expect(dailyPrice({ pricePerDay: 920, tiers: [{ fromDays: 2, pricePerDay: 0 }] }, 4)).toBe(920);
  });
  it('a single step (demo data) applies from tierFromDays (the 2-days bug)', () => {
    const one = { pricePerDay: 920, tierPricePerDay: 805, tierFromDays: 3 };
    expect(dailyPrice(one, 2)).toBe(920);
    expect(dailyPrice(one, 3)).toBe(805);
    // Without a threshold the demo step starts at 2 days.
    expect(dailyPrice({ pricePerDay: 920, tierPricePerDay: 805 }, 1)).toBe(920);
    expect(dailyPrice({ pricePerDay: 920, tierPricePerDay: 805 }, 2)).toBe(805);
  });
  it('a car has no step', () => {
    expect(dailyPrice({ pricePerDay: 299 }, 10)).toBe(299);
  });
});

describe('tierSteps («Dès N jours : X / jour» lines)', () => {
  it('lists every cheaper step from 2 days', () => {
    expect(tierSteps(bike)).toEqual([
      { fromDays: 3, pricePerDay: 805 },
      { fromDays: 7, pricePerDay: 700 },
    ]);
  });
  it('falls back to the single demo step, and is empty for a car', () => {
    expect(tierSteps({ pricePerDay: 920, tierPricePerDay: 805 })).toEqual([{ fromDays: 2, pricePerDay: 805 }]);
    expect(tierSteps({ pricePerDay: 299 })).toEqual([]);
  });
});
