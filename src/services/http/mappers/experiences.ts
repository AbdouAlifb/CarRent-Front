/**
 * Experiences: response schemas and pure mappers.
 * Endpoints: /api/client/activities, /api/client/activities/:id, /api/client/activities/public/:publicId,
 * /api/client/activities/:id/slots, /api/client/activities/:id/quote, /api/activity-wishlist.
 */
import { addDays, parseISO } from 'date-fns';
import { z } from 'zod';
import { toISODate } from '@/lib/clock';
import { formatDays } from '@/lib/format';
import type {
  Experience,
  ExperienceAddon,
  ExperienceDay,
  ExperiencePack,
  ExperienceQuote,
  ExperienceSelection,
  ExperienceSummary,
  PaymentMode,
  PriceLine,
} from '../../domain';
import { assetUrl } from './media';

/* ── Schemas ────────────────────────────────────────────────────────────── */

const n = z.number().nullish();
const s = z.string().nullish();
const b = z.boolean().nullish();

const TierSchema = z.object({ minParticipants: n, maxParticipants: n, pricePerPerson: n }).passthrough();
const AddonSchema = z.object({ name: z.string(), price: n, required: b, description: s }).passthrough();
const OptionSchema = z
  .object({
    _id: z.string(),
    name: s,
    title: s,
    description: s,
    pricingMode: s,
    groupPrice: n,
    maxParticipants: n,
    priceTiers: z.array(TierSchema).nullish(),
    childPricePerPerson: n,
    isDefault: b,
    order: n,
    isAvailable: b,
    addons: z.array(AddonSchema).nullish(),
  })
  .passthrough();
const ImageSchema = z.union([z.string(), z.object({ url: s, alt: s, order: n, isMain: b }).passthrough()]);

export const ActivitySchema = z
  .object({
    _id: z.string(),
    publicId: s,
    title: z.string(),
    city: s,
    citySlug: s,
    slug: s,
    categoryId: z.union([z.string(), z.object({ _id: z.string(), name: s, slug: s }).passthrough()]).nullish(),
    images: z.array(ImageSchema).nullish(),
    durationMinutes: n,
    isMultiDay: b,
    bookingType: s,
    pricingModel: s,
    basePricePerPerson: n,
    basePricePerGroup: n,
    childPricePerPerson: n,
    groupSizeMin: n,
    groupSizeMax: n,
    difficulty: s,
    languages: z.array(z.string()).nullish(),
    cancellationPolicy: s,
    cancellationTerms: z.object({ fullRefundHoursBefore: n, notes: s }).passthrough().nullish(),
    descriptionShort: s,
    descriptionLong: s,
    includes: z.array(z.string()).nullish(),
    excludes: z.array(z.string()).nullish(),
    whatToBring: z.array(z.string()).nullish(),
    meetingPoint: z.object({ address: s, instructionsFr: s }).passthrough().nullish(),
    options: z.array(OptionSchema).nullish(),
    addons: z.array(AddonSchema).nullish(),
    fromPriceMinor: n,
    compareAtFromMinor: n,
    displayRating: z.object({ avg: n, total: n }).passthrough().nullish(),
    scheduleTemplate: z
      .object({
        weeklyPattern: z
          .array(z.object({ dayOfWeek: n, times: z.array(z.string()).nullish() }).passthrough())
          .nullish(),
      })
      .passthrough()
      .nullish(),
    status: s,
  })
  .passthrough();
export type ActivityRecord = z.infer<typeof ActivitySchema>;
export const ActivityListSchema = z.array(ActivitySchema);

export const SlotSchema = z
  .object({
    _id: z.string(),
    date: z.string(),
    startTime: s,
    endTime: s,
    status: s,
    optionId: s,
    scheduleId: s,
    capacity: n,
    capacityMax: n,
    participantsBooked: n,
    cutoffAt: s,
  })
  .passthrough();
export const SlotListSchema = z.array(SlotSchema);
export type SlotRecord = z.infer<typeof SlotSchema>;

export const ActivityQuoteSchema = z
  .object({
    total: z.number(),
    totalMinor: n,
    platformFeeMinor: n,
    agencyRevenueMinor: n,
    seats: n,
    optionId: s,
    slotId: s,
    bookable: b,
    blockedBy: s,
    breakdown: z
      .array(
        z
          .object({ kind: s, label: s, categoryKey: s, quantity: n, unitMinor: n, amountMinor: z.number(), key: s })
          .passthrough(),
      )
      .default([]),
  })
  .passthrough();
export type ActivityQuoteRecord = z.infer<typeof ActivityQuoteSchema>;

/* ── Helpers ────────────────────────────────────────────────────────────── */

/** The backend's business time zone (slot dates are local midnights there). */
const TZ = 'Africa/Casablanca';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
/** A stored instant → its calendar day in Morocco (`yyyy-MM-dd`). */
export const moroccoDay = (iso: string): string => dayFmt.format(new Date(iso));

export const isObjectId = (v: string) => /^[a-f\d]{24}$/i.test(v);

const DIFFICULTY: Record<string, string> = {
  easy: 'Facile',
  moderate: 'Modérée',
  medium: 'Modérée',
  challenging: 'Exigeante',
  hard: 'Difficile',
  difficult: 'Difficile',
};
const CANCELLATION: Record<string, string> = {
  flexible: 'Annulation flexible',
  moderate: 'Annulation modérée',
  strict: 'Annulation stricte',
};

export function durationLabel(minutes: number | null | undefined, multiDay?: boolean | null): string {
  const m = Math.max(0, Number(minutes) || 0);
  if (!m) return '';
  if (multiDay || m >= 24 * 60) {
    const d = Math.max(1, Math.round(m / (24 * 60)));
    return formatDays(d);
  }
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${String(rest).padStart(2, '0')}` : `${h} h`;
}

const optionLabel = (o: z.infer<typeof OptionSchema>) => (o.title || o.name || '').trim();

/** Options in display order (bookable only), the default one first-flagged. */
export function sortedOptions(a: ActivityRecord) {
  return [...(a.options ?? [])]
    .filter((o) => o.isAvailable !== false)
    .sort((x, y) => (Number(x.order) || 0) - (Number(y.order) || 0));
}

export const defaultOption = (a: ActivityRecord) => {
  const opts = sortedOptions(a);
  return opts.find((o) => o.isDefault) ?? opts[0];
};

const isPerGroup = (a: ActivityRecord) => a.pricingModel === 'per_group';

/**
 * Add-ons the backend actually charges: with options, each option's own catalogue (the activity-level
 * list is ignored by the legacy pricing engine once an option is chosen); without options, the activity's.
 */
export function chargeableAddons(a: ActivityRecord): { name: string; price: number }[] {
  const opts = sortedOptions(a);
  const source = opts.length ? opts.flatMap((o) => o.addons ?? []) : (a.addons ?? []);
  const seen = new Set<string>();
  return source
    .filter((x) => !x.required && !seen.has(x.name) && seen.add(x.name))
    .map((x) => ({ name: x.name, price: Number(x.price) || 0 }));
}

export const addonId = (i: number) => `a${i}`;

/** Per-person price for 1, 2, 3… participants from tiered packs (index = participants − 1). */
export function expandTiers(tiers: z.infer<typeof TierSchema>[] | null | undefined): number[] | undefined {
  const list = (tiers ?? []).filter((t) => Number(t.pricePerPerson) > 0 && Number(t.minParticipants) >= 1);
  if (list.length < 2) return undefined;
  const last = Math.max(...list.map((t) => Number(t.maxParticipants ?? t.minParticipants)));
  const out: number[] = [];
  for (let k = 1; k <= last; k++) {
    const t = list.find(
      (x) => k >= Number(x.minParticipants) && (x.maxParticipants == null || k <= Number(x.maxParticipants)),
    );
    if (!t) break;
    out.push(Number(t.pricePerPerson));
  }
  return out.length ? out : undefined;
}

function packPrice(o: z.infer<typeof OptionSchema>): number {
  if (o.pricingMode === 'per_group') return Number(o.groupPrice) || 0;
  const prices = (o.priceTiers ?? []).map((t) => Number(t.pricePerPerson)).filter((p) => p > 0);
  return prices.length ? Math.min(...prices) : 0;
}

function sortedImages(baseUrl: string, a: ActivityRecord) {
  return [...(a.images ?? [])]
    .map((img, i) =>
      typeof img === 'string'
        ? { url: assetUrl(baseUrl, img), alt: '', order: i, main: false }
        : { url: assetUrl(baseUrl, img.url), alt: img.alt ?? '', order: Number(img.order ?? i), main: !!img.isMain },
    )
    .filter((i) => i.url)
    .sort((x, y) => Number(y.main) - Number(x.main) || x.order - y.order);
}

const categoryName = (a: ActivityRecord) =>
  a.categoryId && typeof a.categoryId === 'object' ? (a.categoryId.name ?? '') : '';

/* ── Mappers ────────────────────────────────────────────────────────────── */

export function toExperienceSummary(a: ActivityRecord, baseUrl: string): ExperienceSummary {
  const imgs = sortedImages(baseUrl, a);
  const perGroup = isPerGroup(a);
  const groupPrices = sortedOptions(a)
    .filter((o) => o.pricingMode === 'per_group' && Number(o.groupPrice) > 0)
    .map((o) => Number(o.groupPrice));
  const fromPrice = perGroup
    ? groupPrices.length
      ? Math.min(...groupPrices)
      : Number(a.basePricePerGroup) || 0
    : Number(a.fromPriceMinor ?? 0) / 100 || Number(a.basePricePerPerson) || 0;
  const compareAt = a.compareAtFromMinor ? a.compareAtFromMinor / 100 : undefined;
  return {
    id: a._id,
    title: a.title,
    category: categoryName(a),
    city: a.city ?? '',
    image: imgs[0]?.url ?? '',
    imageAlt: imgs[0]?.alt || a.title,
    duration: durationLabel(a.durationMinutes, a.isMultiDay),
    durationMinutes: Number(a.durationMinutes) || 0,
    groupLabel: a.bookingType === 'private' ? 'Groupe privé' : `Jusqu’à ${Number(a.groupSizeMax) || 1} pers.`,
    difficulty: a.difficulty ? (DIFFICULTY[a.difficulty] ?? a.difficulty) : undefined,
    fromPrice,
    compareAt: compareAt && compareAt > fromPrice ? compareAt : undefined,
    priceUnit: perGroup ? 'vehicle' : 'person',
  };
}

function modeLabel(a: ActivityRecord, category: string): string {
  const priv = a.bookingType === 'private';
  if (a.isMultiDay || (Number(a.durationMinutes) || 0) >= 24 * 60) return priv ? 'Circuit privé' : 'Circuit partagé';
  if (/transfert/i.test(category)) return priv ? 'Transfert privé' : 'Transfert partagé';
  return priv ? 'Excursion privée' : 'Excursion partagée';
}

function cancellationLabel(a: ActivityRecord): string {
  const hours = a.cancellationTerms?.fullRefundHoursBefore;
  if (hours != null) return `Remboursement intégral jusqu’à ${hours} h avant`;
  return CANCELLATION[a.cancellationPolicy ?? ''] ?? 'Conditions d’annulation du prestataire';
}

function startTimeOf(a: ActivityRecord): string | undefined {
  const times = new Set((a.scheduleTemplate?.weeklyPattern ?? []).flatMap((d) => d.times ?? []));
  return times.size === 1 ? [...times][0] : undefined;
}

const sentenceList = (items: string[] | null | undefined) => (items ?? []).filter(Boolean).join(' · ');

export function toExperience(a: ActivityRecord, baseUrl: string): Experience {
  const summary = toExperienceSummary(a, baseUrl);
  const imgs = sortedImages(baseUrl, a);
  const options = sortedOptions(a);
  const def = defaultOption(a);
  const perGroup = isPerGroup(a);
  const tiers = perGroup ? undefined : expandTiers(def?.priceTiers);
  const childPP = def ? Number(def.childPricePerPerson) || 0 : Number(a.childPricePerPerson) || 0;
  const maxFromOptions = Math.max(0, ...options.map((o) => Number(o.maxParticipants) || 0));
  const packs: ExperiencePack[] = options.length
    ? options.map((o) => ({ id: o._id, label: optionLabel(o) || a.title, price: packPrice(o), popular: !!o.isDefault }))
    : [
        {
          id: 'default',
          label: a.title,
          price: perGroup ? Number(a.basePricePerGroup) || 0 : Number(a.basePricePerPerson) || 0,
          popular: true,
        },
      ];
  const addons: ExperienceAddon[] = chargeableAddons(a).map((x, i) => ({
    id: addonId(i),
    label: x.name,
    price: x.price,
  }));
  const rating =
    a.displayRating && Number(a.displayRating.total) > 0
      ? { average: Number(a.displayRating.avg) || 0, count: Number(a.displayRating.total) }
      : undefined;
  return {
    ...summary,
    gallery: imgs.slice(1).map((i) => i.url),
    startTime: startTimeOf(a),
    cancellation: cancellationLabel(a),
    mode: modeLabel(a, summary.category),
    place: a.city ? `Au départ de ${a.city}` : '',
    description: (a.descriptionLong || a.descriptionShort || '').trim(),
    included: sentenceList(a.includes),
    excluded: sentenceList(a.excludes),
    bring: sentenceList(a.whatToBring),
    meetingPoint: [a.meetingPoint?.address, a.meetingPoint?.instructionsFr].filter(Boolean).join(' '),
    pricing: perGroup ? 'per_group' : tiers ? 'tiered' : 'per_person',
    tiers,
    maxGroup: perGroup && maxFromOptions ? maxFromOptions : Math.max(1, Number(a.groupSizeMax) || 1),
    // A zero child price means «no child rate» for the backend (children pay the adult price):
    // children are then simply counted as participants.
    childPrice: perGroup || childPP <= 0 ? null : childPP,
    packs,
    addons,
    languages: a.languages ?? [],
    rating,
  };
}

/**
 * Seats still sellable on a departure, null when uncapped: port of
 * `domain/activities/availability/capacityPolicy.js` (effectiveCapacityMax / seatsRemaining).
 */
export function seatsRemaining(slot: SlotRecord): number | null {
  const declared = Number(slot.capacityMax);
  let max: number | null;
  if (Number.isFinite(declared) && declared > 0) max = declared;
  else if (slot.capacityMax === 0) max = 0;
  else if (slot.scheduleId) max = null;
  else {
    const legacy = Number(slot.capacity);
    max = Number.isFinite(legacy) && legacy > 0 ? legacy : null;
  }
  return max === null ? null : Math.max(0, max - (Number(slot.participantsBooked) || 0));
}

/** Days `from` … `from + count − 1` with their open slots. */
export function toExperienceDays(slots: SlotRecord[], from: string, count = 5): ExperienceDay[] {
  const byDay = new Map<string, SlotRecord[]>();
  for (const slot of slots) {
    if (slot.status && slot.status !== 'open') continue;
    if (slot.cutoffAt && new Date(slot.cutoffAt).getTime() <= Date.now()) continue;
    const day = moroccoDay(slot.date);
    byDay.set(day, [...(byDay.get(day) ?? []), slot]);
  }
  return Array.from({ length: count }, (_, i) => {
    const date = toISODate(addDays(parseISO(from), i));
    const open = (byDay.get(date) ?? []).filter((sl) => seatsRemaining(sl) !== 0);
    const remaining = open.map((sl) => seatsRemaining(sl) ?? Infinity);
    return {
      date,
      available: open.length > 0,
      low: open.length > 0 && Math.max(...remaining) <= 3,
      times: open.map((sl) => sl.startTime ?? '').filter(Boolean),
    };
  });
}

/**
 * The slot a selection books: the first open departure of the day for the pack (or any pack) with
 * enough seats for the party. (The page has no time picker yet: days with several departures, like
 * transfers, book the earliest.)
 */
export function pickSlot(
  slots: SlotRecord[],
  date: string,
  optionId: string | undefined,
  seats = 1,
): SlotRecord | undefined {
  return slots
    .filter((sl) => (!sl.status || sl.status === 'open') && moroccoDay(sl.date) === date)
    .filter((sl) => !sl.optionId || !optionId || sl.optionId === optionId)
    .filter((sl) => {
      const left = seatsRemaining(sl);
      return left === null || left >= seats;
    })
    .sort((x, y) => (x.startTime ?? '').localeCompare(y.startTime ?? ''))[0];
}

/** Request body of POST /api/client/activities/:id/quote (and the shared part of the booking). */
export function quoteBody(a: ActivityRecord, sel: ExperienceSelection, slot: SlotRecord | undefined) {
  const addons = chargeableAddons(a);
  const option = sortedOptions(a).find((o) => o._id === sel.packId);
  return {
    optionId: option?._id,
    slotId: slot?._id,
    date: sel.date,
    startTime: slot?.startTime ?? undefined,
    participantCount: { adults: sel.adults, children: sel.children, infants: 0 },
    selectedAddons: sel.addonIds
      .map((id) => addons[Number(id.slice(1))])
      .filter((x): x is { name: string; price: number } => !!x)
      .map((x) => ({ name: x.name })),
  };
}

export function toExperienceQuote(q: ActivityQuoteRecord, paymentMode: PaymentMode): ExperienceQuote {
  const lines: PriceLine[] = q.breakdown.map((l) => {
    const amount = l.amountMinor / 100;
    const qty = Number(l.quantity) || 0;
    const unit = l.unitMinor != null ? l.unitMinor / 100 : undefined;
    if (l.kind === 'participant') {
      const child = l.categoryKey === 'child';
      return {
        kind: 'base' as const,
        label: child ? 'Enfants' : 'Adultes',
        amount,
        unitPrice: unit,
        quantityLabel: child ? `${qty} ${qty > 1 ? 'enfants' : 'enfant'}` : String(qty),
      };
    }
    if (l.kind === 'tier')
      return { kind: 'base' as const, label: `Groupe · ${qty} ${qty > 1 ? 'personnes' : 'personne'}`, amount };
    if (l.kind === 'addon') return { kind: 'fee' as const, label: l.label ?? 'Option', amount };
    if (l.kind === 'pickup') return { kind: 'fee' as const, label: 'Prise en charge', amount };
    if (amount < 0) return { kind: 'discount' as const, label: l.label ?? 'Ajustement', amount: -amount };
    return {
      kind: 'fee' as const,
      label: l.label === 'Ajustement saisonnier' || !l.label ? 'Tarif saisonnier' : l.label,
      amount,
    };
  });
  return {
    lines,
    total: q.total,
    participants: Number(q.seats) || 0,
    paymentMode,
  };
}
