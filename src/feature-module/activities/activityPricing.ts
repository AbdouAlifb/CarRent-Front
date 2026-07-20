/**
 * Storefront pricing helper for activities — mirrors the backend
 * activityPricingService so the UI can show accurate prices. The backend remains
 * authoritative on the charged amount; this is for display only.
 *
 * Supports packs/options (per-person tiers by group size) with a legacy flat fallback.
 * See specs/modules/activities/packs-options.md.
 */
import { Activity, ActivityOption, ActivityPriceTier, ActivityAddon } from './types';

export function activityOptions(activity?: Activity | null): ActivityOption[] {
  return (activity?.options || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
}

export function hasPacks(activity?: Activity | null): boolean {
  return activityOptions(activity).length > 0;
}

export function defaultOption(activity?: Activity | null): ActivityOption | null {
  const opts = activityOptions(activity);
  return opts.find((o) => o.isDefault) || opts[0] || null;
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

/**
 * Display info for a group-priced pack: the (seasonal-adjusted) flat total and
 * the number of people included. Null for per-person packs.
 */
export function groupPackInfo(
  activity: Activity | null | undefined,
  optionId?: string | null,
  slotDate?: string | null
): { price: number; maxIncluded: number | null } | null {
  const option = resolveOption(activity, optionId);
  if (!option || !isGroupPack(option)) return null;
  const base = Number(option.groupPrice || 0);
  return {
    price: applySeasonal(base, resolveSeasonalRate(activity, slotDate)),
    maxIncluded: option.maxParticipants == null ? null : Number(option.maxParticipants),
  };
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
  if (!option || !tiers.length) return { min: actMin, max: actMax, fixed: false };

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

function addonsTotal(selected: ActivityAddon[] | undefined, catalog: ActivityAddon[] | undefined): number {
  const cat = catalog || [];
  const seen = new Set<string>();
  let total = 0;
  for (const sel of selected || []) {
    if (!sel?.name || seen.has(sel.name)) continue;
    const match = cat.find((a) => a.name === sel.name);
    if (match) { total += Number(match.price || 0); seen.add(sel.name); }
  }
  for (const a of cat) {
    if (a.required && !seen.has(a.name)) { total += Number(a.price || 0); seen.add(a.name); }
  }
  return total;
}

// ── Seasonal pricing + discount (mirror of backend activityPricingService) ────
export function resolveSeasonalRate(activity?: Activity | null, slotDate?: string | null) {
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

function applySeasonal(base: number, rate: any): number {
  if (!rate) return base;
  const v = Number(rate.adjustmentValue || 0);
  const adjusted = rate.adjustmentType === 'absolute' ? base + v : base * (1 + v / 100);
  return Math.max(0, Math.round(adjusted * 100) / 100);
}

/** Label of the seasonal rate covering the slot date (for a UI note), or null. */
export function seasonalLabel(activity?: Activity | null, slotDate?: string | null): string | null {
  const r = resolveSeasonalRate(activity, slotDate);
  return r ? (r.label || 'Tarif saisonnier') : null;
}

/** Resolve the seasonal-adjusted base subtotal (no add-ons) for a selection. */
function baseSubtotal(
  activity: Activity,
  opts: { optionId?: string | null; adults: number; children?: number; slotDate?: string | null }
): number | null {
  const adults = Number(opts.adults || 0);
  const children = Number(opts.children || 0);
  const seats = adults + children;
  const option = resolveOption(activity, opts.optionId);
  let base: number;
  if (option && isGroupPack(option)) {
    // Flat privatisation price — constant for 1..maxParticipants people.
    const included = Number(option.maxParticipants) || null;
    if (seats < 1 || (included && seats > included)) return null;
    base = Number(option.groupPrice || 0);
  } else if (option) {
    const tier = pickTier(option.priceTiers, seats);
    if (!tier) return null;
    const childPP = option.childPricePerPerson || 0;
    base = adults * tier.pricePerPerson + children * (childPP || tier.pricePerPerson);
  } else {
    base =
      activity.pricingModel === 'per_group'
        ? activity.basePricePerGroup || 0
        : adults * (activity.basePricePerPerson || 0) + children * (activity.childPricePerPerson || 0);
  }
  return applySeasonal(base, resolveSeasonalRate(activity, opts.slotDate));
}

/**
 * Total display price for a booking selection (seasonal applied to base, then add-ons).
 * Returns 0 when no tier matches (the UI should block submit in that case).
 */
export function priceFor(
  activity: Activity | null | undefined,
  opts: { optionId?: string | null; adults: number; children?: number; selectedAddons?: ActivityAddon[]; slotDate?: string | null }
): number {
  if (!activity) return 0;
  const sub = baseSubtotal(activity, opts);
  if (sub == null) return 0;
  const option = resolveOption(activity, opts.optionId);
  return sub + addonsTotal(opts.selectedAddons, option ? option.addons : activity.addons);
}

/** Per-person unit price (seasonal-applied, add-ons excluded) for "X × N" lines. */
export function unitPriceFor(
  activity: Activity | null | undefined,
  opts: { optionId?: string | null; seats: number; slotDate?: string | null }
): number {
  if (!activity) return 0;
  const seats = Number(opts.seats || 0);
  if (seats > 0) {
    const sub = baseSubtotal(activity, { optionId: opts.optionId, adults: seats, slotDate: opts.slotDate });
    if (sub != null) return Math.round((sub / seats) * 100) / 100;
  }
  // Fallback: raw tier / base unit when seats unknown.
  const option = resolveOption(activity, opts.optionId);
  if (option) return (pickTier(option.priceTiers, seats) || (option.priceTiers || [])[0])?.pricePerPerson || 0;
  return activity.pricingModel === 'per_group' ? activity.basePricePerGroup || 0 : activity.basePricePerPerson || 0;
}

/**
 * Display-only struck "old" price from a final amount + the activity discount config.
 * percentage = "X% off" (struck = amount / (1 - X/100)); absolute = amount + X.
 * Returns null when no discount applies. NEVER the charged price.
 */
export function compareAtFor(activity: Activity | null | undefined, amount: number): number | null {
  const d: any = activity?.discount;
  if (!d || !d.enabled) return null;
  const v = Number(d.compareAtValue || 0);
  if (v <= 0) return null;
  let struck: number;
  if (d.compareAtType === 'absolute') struck = amount + v;
  else { if (v >= 100) return null; struck = amount / (1 - v / 100); }
  struck = Math.round(struck * 100) / 100;
  return struck > amount ? struck : null;
}

/** Discount badge text, e.g. "-20%". Null when no percentage discount. */
export function discountBadge(activity?: Activity | null): string | null {
  const d: any = activity?.discount;
  if (!d?.enabled || d.compareAtType !== 'percentage') return null;
  const v = Number(d.compareAtValue || 0);
  return v > 0 && v < 100 ? `-${v}%` : null;
}

/** "From" price for cards/headers: cheapest per-person at a single participant across packs. */
export function fromPrice(activity?: Activity | null): number {
  const opts = activityOptions(activity);
  if (opts.length) {
    const prices = opts
      .map((o) => isGroupPack(o)
        ? Number(o.groupPrice || 0) || undefined
        : (pickTier(o.priceTiers, 1) || (o.priceTiers || [])[0])?.pricePerPerson)
      .filter((p): p is number => typeof p === 'number' && p > 0);
    return prices.length ? Math.min(...prices) : 0;
  }
  return activity?.pricingModel === 'per_group'
    ? activity?.basePricePerGroup || 0
    : activity?.basePricePerPerson || 0;
}
