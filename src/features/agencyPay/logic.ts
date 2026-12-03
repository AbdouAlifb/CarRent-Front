/*
 * Pure rules of the agency subscription pay page (agency pack 9.2). Plans come from the server's catalogue; the
 * page only groups and picks them. Prices shown are the catalogue's display amounts (the server charges the plan's
 * Stripe price): never a computed total.
 */
import type { AgencyPayInterval, AgencyPayPlan, AgencyPayView } from '@/services/domain';

/** The suffix of the plan that adds the Cardnd bookings option to a management plan (D15: `*_resa`). */
export const BOOKINGS_SUFFIX = '_resa';

/** A management plan and, when the catalogue has it, the same plan with the Cardnd bookings option. */
export interface PlanFamily {
  key: string;
  base: AgencyPayPlan | null;
  withBookings: AgencyPayPlan | null;
}

const familyKey = (key: string) => (key.endsWith(BOOKINGS_SUFFIX) ? key.slice(0, -BOOKINGS_SUFFIX.length) : key);
/** Agency pack 8.1: the server's `family` decides; the `_resa` naming rule only for an older catalogue without it. */
const groupOf = (plan: AgencyPayPlan) => plan.family || familyKey(plan.key);
const isOption = (plan: AgencyPayPlan) => (plan.family ? plan.marketplace : plan.key.endsWith(BOOKINGS_SUFFIX));

/**
 * Groups `essentiel` + `essentiel_resa` into one family (the option is a switch, Phase 8.1), in catalogue order.
 * A plan with the marketplace but no `_resa` key, or a lone `_resa`, stands as its own family.
 */
export function planFamilies(plans: AgencyPayPlan[]): PlanFamily[] {
  const families: PlanFamily[] = [];
  const byKey = new Map<string, PlanFamily>();
  for (const plan of plans) {
    const key = groupOf(plan);
    let family = byKey.get(key);
    if (!family) {
      family = { key, base: null, withBookings: null };
      byKey.set(key, family);
      families.push(family);
    }
    if (plan.family) {
      if (plan.marketplace) family.withBookings = family.withBookings ?? plan;
      else family.base = family.base ?? plan;
    } else if (plan.key.endsWith(BOOKINGS_SUFFIX) || (plan.marketplace && plan.key === key && !family.base)) {
      if (plan.key.endsWith(BOOKINGS_SUFFIX)) family.withBookings = plan;
      else family.base = plan;
    } else {
      family.base = plan;
    }
  }
  return families;
}

/** The plan of a family for the switch position (falls back to the one that exists). */
export const planOf = (family: PlanFamily, bookings: boolean): AgencyPayPlan | null =>
  (bookings ? family.withBookings ?? family.base : family.base ?? family.withBookings) ?? null;

/** The switch shows only when the family has both plans. */
export const hasBookingsSwitch = (family: PlanFamily): boolean => !!family.base && !!family.withBookings;

export interface PayChoice {
  family: string;
  bookings: boolean;
  interval: AgencyPayInterval;
}

/** What the page opens on: the plan picked at sign-up (and its interval), else the first plan, monthly. */
export function initialChoice(view: Pick<AgencyPayView, 'plans' | 'selectedPlan' | 'selectedInterval'>): PayChoice | null {
  const families = planFamilies(view.plans);
  if (!families.length) return null;
  const selected = view.selectedPlan ? view.plans.find((p) => p.key === view.selectedPlan) : undefined;
  const selectedGroup = selected ? groupOf(selected) : view.selectedPlan ? familyKey(view.selectedPlan) : null;
  const picked = selectedGroup ? families.find((f) => f.key === selectedGroup) : undefined;
  const family = picked ?? families[0];
  if (!family) return null;
  const bookings = !!view.selectedPlan && (selected ? isOption(selected) : view.selectedPlan.endsWith(BOOKINGS_SUFFIX)) && !!family.withBookings;
  const plan = planOf(family, bookings);
  const wanted = view.selectedInterval ?? 'month';
  const interval = plan && plan.intervals.includes(wanted) ? wanted : (plan?.intervals[0] ?? 'month');
  return { family: family.key, bookings, interval };
}

/** The interval to keep after a change of plan: the same when the plan sells it, else its first one. */
export const intervalFor = (plan: AgencyPayPlan | null, wanted: AgencyPayInterval): AgencyPayInterval =>
  (plan && !plan.intervals.includes(wanted) ? plan.intervals[0] : undefined) ?? wanted;

/** What the option adds to the base plan on that interval, for « +50 MAD / mois » (null when unknown). */
export function optionExtra(family: PlanFamily, interval: AgencyPayInterval): number | null {
  const a = family.base?.prices[interval];
  const b = family.withBookings?.prices[interval];
  return typeof a === 'number' && typeof b === 'number' && b > a ? b - a : null;
}

/**
 * What the page offers:
 *  - `card`  — a running Stripe subscription in payment trouble: update the card;
 *  - `renew` — a bank-transfer period in its last days: a card payment renews it;
 *  - `done`  — paid (or exempt): nothing to buy;
 *  - `pay`   — choose a plan and pay by card.
 */
export type PayMode = 'card' | 'renew' | 'done' | 'pay';

export function payMode(view: Pick<AgencyPayView, 'subscribed' | 'canUpdateCard' | 'renewableFrom' | 'serverTime'>, now = new Date()): PayMode {
  if (view.canUpdateCard) return 'card';
  if (!view.subscribed) return 'pay';
  const clock = view.serverTime ? new Date(view.serverTime) : now;
  if (view.renewableFrom && new Date(view.renewableFrom).getTime() <= clock.getTime()) return 'renew';
  return 'done';
}

/** The trial line under the price: the first charge waits for the trial's end, or starts today. */
export type TrialNote = 'none' | 'kept' | 'endsNow';

export function trialNote(view: Pick<AgencyPayView, 'trialDaysLeft' | 'endsTrialNow'>, planKey: string | undefined): TrialNote {
  if (!planKey || view.trialDaysLeft <= 0) return 'none';
  return view.endsTrialNow[planKey] ? 'endsNow' : 'kept';
}

/**
 * Where the page may send the browser after checkout / portal: a Stripe page over https, or this site (the demo
 * data source). Anything else is refused, so a tampered answer can never redirect an agency elsewhere.
 */
export function isAllowedRedirect(url: string, origin: string): boolean {
  try {
    const u = new URL(url);
    if (u.origin === origin) return true;
    return u.protocol === 'https:' && (u.hostname === 'stripe.com' || u.hostname.endsWith('.stripe.com'));
  } catch {
    return false;
  }
}
