/**
 * activityQuote — the storefront's only source of an activity price (B12.4).
 *
 * Why this replaced `activityPricing.ts`'s arithmetic: the same pricing rules used to
 * live in three places (backend engine, this app, the mobile app), so a tier or a
 * commission change had to ship on three release trains before the price a client SAW
 * matched the one they were CHARGED. This module asks `POST /api/client/activities/:id/quote`
 * and renders whatever comes back. It computes nothing.
 *
 * `activityPricing.ts` survives for what is genuinely a display concern — which packs
 * exist, the allowed headcount, the labels — but no longer decides money.
 */
import axios from 'axios';
import BASE_URL from '../../config';

/** Minor units → the major-unit figure the UI formats. */
const major = (minor?: number | null): number | null =>
  minor === null || minor === undefined ? null : minor / 100;

export interface QuoteLine {
  kind: 'participant' | 'tier' | 'addon' | 'adjustment' | 'pickup';
  label: string;
  quantity: number;
  freeCount?: number;
  unit: number;
  amount: number;
}

export interface ActivityQuote {
  optionId: string | null;
  scheduleId: string | null;
  slotId: string | null;
  currency: string;
  total: number;
  compareAt: number | null;
  seats: number;
  lines: QuoteLine[];
  /**
   * False when the booking cannot go through as selected — the cut-off has passed, or
   * a pickup option has no covered address yet. Price shown, button disabled.
   */
  bookable: boolean;
  /** Which of the two blocked it: 'cutoff' | 'pickup_required' | null. */
  blockedBy: 'cutoff' | 'pickup_required' | null;
  cutoffAt: string | null;
  /** True when this option is a pickup product and an address must be chosen. */
  pickupRequired: boolean;
  pickup: { covered: boolean; reason?: string; surcharge: number | null } | null;
}

export interface QuoteSelection {
  eligibilityGrantId?: string | null;
  optionId?: string | null;
  slotId?: string | null;
  date?: string | null;
  startTime?: string | null;
  participants: number;
  children?: number;
  infants?: number;
  selectedAddonNames?: string[];
  pickup?: { address?: string; geo?: { lat: number; lng: number }; placeId?: string } | null;
}

export class QuoteError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Ask the server what this selection costs. Sends CHOICES only — an amount coming from
 * the browser would be ignored by the server anyway, and sending one invites the habit.
 */
export async function fetchActivityQuote(
  activityId: string,
  selection: QuoteSelection
): Promise<ActivityQuote | null> {
  const body: Record<string, unknown> = {
    participantCount: {
      adults: selection.participants,
      children: selection.children || 0,
      infants: selection.infants || 0,
    },
  };
  if (selection.eligibilityGrantId) body.eligibilityGrantId = selection.eligibilityGrantId;
  if (selection.optionId) body.optionId = selection.optionId;
  if (selection.slotId) body.slotId = selection.slotId;
  if (selection.date) body.date = selection.date;
  if (selection.startTime) body.startTime = selection.startTime;
  if (selection.selectedAddonNames?.length) {
    body.selectedAddons = selection.selectedAddonNames.map(name => ({ name }));
  }
  if (selection.pickup) body.pickup = selection.pickup;

  try {
    const { data } = selection.eligibilityGrantId
      ? await (await import('../../core/services/axiosInstance')).default.post(`/api/client/activities/${activityId}/quote`, body)
      : await axios.post(`${BASE_URL}/api/client/activities/${activityId}/quote`, body);
    return {
      optionId: data.optionId ?? null,
      scheduleId: data.scheduleId ?? null,
      slotId: data.slotId ?? null,
      currency: data.currency || 'MAD',
      total: data.total,
      compareAt: major(data.compareAtMinor),
      seats: data.seats,
      lines: (data.breakdown || []).map((line: any) => ({
        kind: line.kind,
        label: line.label,
        quantity: line.quantity,
        freeCount: line.freeCount || 0,
        unit: major(line.unitMinor) ?? 0,
        amount: major(line.amountMinor) ?? 0,
      })),
      bookable: data.bookable !== false,
      blockedBy: data.blockedBy ?? null,
      cutoffAt: data.cutoffAt ?? null,
      pickupRequired: !!data.pickupRequired,
      pickup: data.pickupSelection
        ? {
            covered: !!data.pickupSelection.covered,
            reason: data.pickupSelection.reason,
            surcharge: major(data.pickupSelection.surchargeMinor),
          }
        : null,
    };
  } catch (err: any) {
    const status = err?.response?.status ?? 0;
    const message = err?.response?.data?.message
      || "Le tarif n'a pas pu être calculé. Merci de réessayer.";
    throw new QuoteError(message, status, err?.response?.data?.code);
  }
}

/**
 * The amount to display and to charge. Null — never 0 — when there is no quote yet: a
 * 0 here would read as a free booking and skip the payment step.
 */
export function quoteTotal(quote: ActivityQuote | null | undefined): number | null {
  return quote ? quote.total : null;
}

/**
 * The "à partir de" figure on a card, computed server-side across whichever price model
 * the activity is on. Null — not 0 — when nothing is priced.
 */
export function activityFromPrice(activity?: { fromPriceMinor?: number | null } | null): number | null {
  return major(activity?.fromPriceMinor ?? null);
}

/**
 * The struck-through price shown beside it. Also the server's: the same marketing
 * formula used to live in this app and in the mobile app, and the two could disagree.
 */
export function activityCompareAt(activity?: { compareAtFromMinor?: number | null } | null): number | null {
  return major(activity?.compareAtFromMinor ?? null);
}

/**
 * What one option row should show, out of the payload's `optionsSummary`. The list shows
 * several prices at once, so it reads what the server already computed rather than
 * firing a quote per row.
 *
 * `amount` is the figure to PRINT: the flat total for a privatisation pack (what the
 * client actually pays), the per-person price otherwise. `fromPriceMinor` alone would
 * print « 53 MAD » for a 160 MAD private transfer, because it is divided by the people
 * it covers so that CARDS can compare options on one row.
 */
export interface OptionPrice {
  amount: number | null;
  basis: 'per_person' | 'per_group';
  /** People included in a flat group price. Null for per-person options. */
  included: number | null;
}

export function optionPrice(
  activity?: { optionsSummary?: Array<any> } | null,
  optionId?: string | null
): OptionPrice {
  const summary = (activity?.optionsSummary || []).find(o => String(o._id) === String(optionId));
  const basis: 'per_person' | 'per_group' = summary?.priceBasis === 'per_group' ? 'per_group' : 'per_person';
  return {
    amount: major(basis === 'per_group'
      ? (summary?.groupPriceMinor ?? null)
      : (summary?.fromPriceMinor ?? null)),
    basis,
    included: summary?.groupSizeIncluded ?? null,
  };
}

/** The per-person figure of one option — comparable across options, for cards. */
export function optionFromPrice(
  activity?: { optionsSummary?: Array<{ _id?: string | null; fromPriceMinor?: number | null }> } | null,
  optionId?: string | null
): number | null {
  const summary = (activity?.optionsSummary || []).find(o => String(o._id) === String(optionId));
  return major(summary?.fromPriceMinor ?? null);
}
