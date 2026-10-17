/**
 * Storefront SELECTION helpers for activities — which packs exist, which one is
 * selected, how many people a pack allows, what the seasonal note says.
 *
 * ⚠️ It no longer computes money. Until B12.4 this file mirrored the backend
 * `activityPricingService`, which meant a tier or commission change had to ship on
 * three release trains (backend, web, mobile) before the price a client SAW matched the
 * one they were CHARGED. Every amount now comes from the server: `activityQuote.ts` for
 * a selection's total, and `fromPriceMinor` / `optionsSummary` / `compareAtFromMinor`
 * on the public payload for the figures a card or an option row shows.
 *
 * Adding a price calculation back to this file re-opens that defect. Don't.
 *
 * See specs/modules/activities/packs-options.md and specs/modules/payments/.
 */
import { Activity, ActivityOption, ActivityPriceTier } from './types';

export function activityOptions(activity?: Activity | null): ActivityOption[] {
  return (activity?.options || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
}

export function hasPacks(activity?: Activity | null): boolean {
  return activityOptions(activity).length > 0;
}

export function defaultOption(activity?: Activity | null): ActivityOption | null {
  const opts = activityOptions(activity);
  return opts.find(o => String(o._id) === String(activity?.fromPriceOptionId)) || opts.find((o) => o.isDefault) || opts[0] || null;
}

export function resolveOption(
  activity?: Activity | null,
  optionId?: string | null
): ActivityOption | null {
  const opts = activityOptions(activity);
  if (!opts.length) return null;
  if (optionId) {
    const found = opts.find((o) => String(o._id) === String(optionId));
    if (found) return found;
  }
  return defaultOption(activity);
}

export function pickTier(
  tiers: ActivityPriceTier[] | undefined,
  seats: number
): ActivityPriceTier | null {
  return (
    (tiers || []).find(
      (t) => seats >= t.minParticipants && (t.maxParticipants == null || seats <= t.maxParticipants)
    ) || null
  );
}

/**
 * Allowed participant range for a selection. When the activity has packs, the
 * chosen pack's tiers define the range (e.g. a private tour with a single
 * min=max=1 tier ⇒ fixed at 1); otherwise the activity's group-size bounds.
 * `fixed` ⇒ min === max with no open-ended ("et plus") tier — the counter must
 * be locked to that value so `pickTier` always resolves (no 0-price fallthrough).
 */
/** True when the pack charges one flat price for the whole group (privatisation). */
export function isGroupPack(option?: ActivityOption | null): boolean {
  return option?.pricingMode === 'per_group';
}

export function participantBounds(
  activity?: Activity | null,
  optionId?: string | null
): { min: number; max: number; fixed: boolean } {
  const actMin = Math.max(1, activity?.groupSizeMin || 1);
  const actMax = Math.max(actMin, activity?.groupSizeMax || 99);
  const option = resolveOption(activity, optionId);
  if (option && isGroupPack(option)) {
    // Flat group price: any headcount from 1 up to the included maximum.
    const max = Number(option.maxParticipants) || actMax;
    return { min: 1, max: Math.max(1, max), fixed: max === 1 };
  }
  const tiers = option?.priceTiers || [];
  if (!option || !tiers.length) { const min = option?.operationalGroupSize?.min || actMin; const max = option?.operationalGroupSize?.max || actMax; return { min, max, fixed: min === max }; }

  let min = Infinity;
  let max = 0;
  let unbounded = false;
  for (const t of tiers) {
    if (t.minParticipants < min) min = t.minParticipants;
    if (t.maxParticipants == null) unbounded = true;
    else if (t.maxParticipants > max) max = t.maxParticipants;
  }
  const lo = Math.max(1, Number.isFinite(min) ? min : actMin);
  const hi = unbounded ? Math.max(lo, actMax) : Math.max(lo, max);
  return { min: lo, max: hi, fixed: !unbounded && lo === hi };
}

/** Short "group size" label for a pack, e.g. "1 pers", "2–4 pers", "4+ pers". */
export function groupSizeLabel(
  activity: Activity | null | undefined,
  optionId: string | null | undefined,
  unit: string
): string {
  const b = participantBounds(activity, optionId);
  if (b.fixed) return `${b.min} ${unit}`;
  if (b.max >= (activity?.groupSizeMax || 99)) return `${b.min}+ ${unit}`;
  return `${b.min}–${b.max} ${unit}`;
}

// ── Seasonal note (a LABEL, not a price) ─────────────────────────────────────
/** The seasonal rate covering the slot date, used only for its label. */
function resolveSeasonalRate(activity?: Activity | null, slotDate?: string | null) {
  if (!slotDate) return null;
  const rates = activity?.seasonalRates || [];
  if (!rates.length) return null;
  const t = new Date(slotDate).getTime();
  return rates.find((r) => {
    const s = new Date(r.startDate).getTime();
    const e = new Date(r.endDate).getTime();
    return Number.isFinite(s) && Number.isFinite(e) && t >= s && t <= e;
  }) || null;
}

/** Label of the seasonal rate covering the slot date (for a UI note), or null. */
export function seasonalLabel(activity?: Activity | null, slotDate?: string | null): string | null {
  const r = resolveSeasonalRate(activity, slotDate);
  return r ? (r.label || 'Tarif saisonnier') : null;
}

/**
 * Discount badge text, e.g. "-20%". A percentage read straight off the config — it
 * multiplies nothing, so it is a label, not a price.
 */
export function discountBadge(activity?: Activity | null): string | null {
  const d: any = activity?.discount;
  if (!d?.enabled || d.compareAtType !== 'percentage') return null;
  const v = Number(d.compareAtValue || 0);
  return v > 0 && v < 100 ? `-${v}%` : null;
}

export function optionTimes(activity: Activity | null, optionId: string | null, date: string): string[] {
  const option = resolveOption(activity, optionId);
  const schedule = (option?.schedules || []).find(s => s.isActive !== false && date >= s.dateFrom.slice(0,10) && date <= s.dateTo.slice(0,10));
  const day = new Date(`${date}T12:00:00`).getDay();
  if (option?.schedules?.length) return schedule?.weeklySlots?.find(d => d.dayOfWeek === day)?.times || schedule?.openingHours?.find(d => d.dayOfWeek === day)?.windows.map(w => w.from) || [];
  return activity?.scheduleTemplate?.weeklyPattern?.find(d => d.dayOfWeek === day)?.times || [];
}
