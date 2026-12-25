import { describe, expect, it } from 'vitest';
import type { AgencyPayPlan } from '@/services/domain';
import { hasBookingsSwitch, initialChoice, intervalFor, optionExtra, payMode, planFamilies, planOf, trialNote } from './logic';

const plan = (key: string, marketplace: boolean, month: number | null, year: number | null): AgencyPayPlan => ({
  key, name: key, description: '', features: [], marketplace, family: null, prices: { month, year },
  intervals: [...(month !== null ? ['month' as const] : []), ...(year !== null ? ['year' as const] : [])],
});
/** Element `i`, or a failed test (strict index access). */
const at = <T,>(a: T[], i: number): T => {
  const v = a[i];
  if (v === undefined) throw new Error(`no element ${i}`);
  return v;
};
const CATALOGUE = [
  plan('essentiel', false, 149, 1490), plan('essentiel_resa', true, 199, 1990),
  plan('complete', false, 249, 2490), plan('complete_resa', true, 299, 2990),
];

describe('agency pay page rules', () => {
  it('groups each plan with its Cardnd bookings option, in catalogue order', () => {
    const f = planFamilies(CATALOGUE);
    expect(f.map((x) => x.key)).toEqual(['essentiel', 'complete']);
    expect(at(f, 0).base?.key).toBe('essentiel');
    expect(at(f, 0).withBookings?.key).toBe('essentiel_resa');
    expect(hasBookingsSwitch(at(f, 0))).toBe(true);
    expect(planOf(at(f, 1), true)?.key).toBe('complete_resa');
    expect(planOf(at(f, 1), false)?.key).toBe('complete');
  });

  it('a plan without a pair stands alone, with no switch', () => {
    // Agreed plans without their pair: Essentiel without its option, the Complète option without its base.
    const f = planFamilies([plan('essentiel', false, 149, null), plan('complete_resa', true, 299, null)]);
    expect(f.map((x) => x.key)).toEqual(['essentiel', 'complete']); // a family named after its base key
    expect(hasBookingsSwitch(at(f, 1))).toBe(false);
    expect(planOf(at(f, 1), true)?.key).toBe('complete_resa');
  });

  it('opens on the plan and interval picked at sign-up; falls back when not sold', () => {
    expect(initialChoice({ plans: CATALOGUE, selectedPlan: 'complete_resa', selectedInterval: 'year' }))
      .toEqual({ family: 'complete', bookings: true, interval: 'year' });
    expect(initialChoice({ plans: CATALOGUE, selectedPlan: null, selectedInterval: null }))
      .toEqual({ family: 'essentiel', bookings: false, interval: 'month' });
    const yearly = [plan('x', false, null, 1000)];
    expect(initialChoice({ plans: yearly, selectedPlan: 'x', selectedInterval: 'month' })?.interval).toBe('year');
    expect(initialChoice({ plans: [], selectedPlan: null, selectedInterval: null })).toBeNull();
    expect(intervalFor(at(yearly, 0), 'month')).toBe('year');
  });

  it('the option price is the catalogue difference (display only)', () => {
    const ess = at(planFamilies(CATALOGUE), 0);
    expect(optionExtra(ess, 'month')).toBe(50);
    expect(optionExtra(ess, 'year')).toBe(500);
    expect(optionExtra(at(planFamilies([plan('a', false, 10, null)]), 0), 'month')).toBeNull();
  });

  it('mode: card trouble first, then renewal window, paid, else pay', () => {
    const base = { subscribed: false, canUpdateCard: false, renewableFrom: null, serverTime: '2026-12-10T10:00:00Z' };
    expect(payMode(base)).toBe('pay');
    expect(payMode({ ...base, subscribed: true, canUpdateCard: true })).toBe('card');
    expect(payMode({ ...base, subscribed: true })).toBe('done');
    expect(payMode({ ...base, subscribed: true, renewableFrom: '2026-12-09T00:00:00Z' })).toBe('renew');
    expect(payMode({ ...base, subscribed: true, renewableFrom: '2026-12-20T00:00:00Z' })).toBe('done');
  });

  it('trial note: kept (first charge at the trial end) unless the server says the plan ends it now', () => {
    expect(trialNote({ trialDaysLeft: 12, endsTrialNow: { essentiel: false } }, 'essentiel')).toBe('kept');
    expect(trialNote({ trialDaysLeft: 12, endsTrialNow: { essentiel: true } }, 'essentiel')).toBe('endsNow');
    expect(trialNote({ trialDaysLeft: 0, endsTrialNow: {} }, 'essentiel')).toBe('none');
  });
});

describe('redirect guard', () => {
  it('only Stripe over https, or this site', async () => {
    const { isAllowedRedirect } = await import('./logic');
    const here = 'https://cardnd.com';
    expect(isAllowedRedirect('https://checkout.stripe.com/c/pay/cs_1', here)).toBe(true);
    expect(isAllowedRedirect('https://billing.stripe.com/p/session/1', here)).toBe(true);
    expect(isAllowedRedirect('https://cardnd.com/agence/abonnement/merci', here)).toBe(true);
    expect(isAllowedRedirect('http://checkout.stripe.com/x', here)).toBe(false);
    expect(isAllowedRedirect('https://stripe.com.evil.ma/x', here)).toBe(false);
    expect(isAllowedRedirect('javascript:alert(1)', here)).toBe(false);
    expect(isAllowedRedirect('not a url', here)).toBe(false);
  });
});

describe('agency pack 8.1: the server family decides the grouping', () => {
  const p = (key: string, family: string | null, marketplace: boolean): AgencyPayPlan => ({
    key, name: key, description: '', features: [], marketplace, family, prices: { month: 1, year: 10 }, intervals: ['month', 'year'],
  });
  it('groups by `family` whatever the keys, and opens on the picked plan with the switch on', () => {
    // Deliberately NOT the agreed keys (starter / starter_plus / pro): the point is that only `family` groups.
    const plans = [p('starter', 'essentiel', false), p('starter_plus', 'essentiel', true), p('pro', 'complete', false)];
    const families = planFamilies(plans);
    expect(families.map((f) => f.key)).toEqual(['essentiel', 'complete']);
    expect(families[0]?.withBookings?.key).toBe('starter_plus');
    expect(initialChoice({ plans, selectedPlan: 'starter_plus', selectedInterval: 'year' })).toEqual({ family: 'essentiel', bookings: true, interval: 'year' });
  });
});

describe('2026-12-19 (owner): no tax on agency subscriptions for now (VCTRUM INC., Canada)', () => {
  it('price strings carry the amount alone: no TTC / VAT / HT', async () => {
    const { fr } = await import('./i18n/fr');
    const { en } = await import('./i18n/en');
    const priced = (m: object) => Object.entries(m as Record<string, string>).filter(([k, v]) => (k.startsWith('price.') || k.startsWith('bookings.extra.')) && v.includes('{amount}'));
    expect(priced(fr).length).toBe(4);
    for (const [, v] of priced(fr)) expect(v).not.toMatch(/TTC|TVA/);
    for (const [, v] of priced(en)) expect(v).not.toMatch(/VAT/);
    expect(JSON.stringify([fr, en])).not.toMatch(/(^|[^A-Za-z])HT([^A-Za-z]|$)/);
  });
});
