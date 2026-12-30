/*
 * Experience checkout rules (AC-01b): what the provider asks for (answers, ages, heights, weights, vehicle
 * allocation, waiver), the form schema built from it (react-hook-form + zod), and the payment gate.
 * Pure: the page renders, these functions decide.
 */
import { z } from 'zod';
import { liveT, zodMessage, type PlainKeyOf } from '@/i18n';
import type {
  Experience,
  ExperienceBookingInput,
  ExperiencePack,
  ExperiencePickup,
  ExperiencePickupChoice,
  ExperienceQuote,
  ExperienceSelection,
  User,
} from '@/services/domain';
import { messages } from './i18n';
import type { Party } from './selection';

/** Messages in the current language, read when the form validates or the page renders. */
const tx = liveT(messages);
const m = (key: PlainKeyOf<typeof messages>) => zodMessage(messages, key);

/** What the option needs per participant (the backend's `bookingRequirements`). */
export interface DetailNeeds {
  ages: boolean;
  heights: boolean;
  weights: boolean;
  /** Self-drive: drivers and passengers (ages of each). */
  allocation: boolean;
  headcount: number;
}

export function detailNeeds(pack: ExperiencePack | undefined, p: Party): DetailNeeds {
  const r = pack?.requirements;
  const allocation = !!pack?.vehicleAllocation;
  return {
    ages: allocation || !!r?.adultCompanion || r?.minAge !== undefined,
    heights: r?.minHeightCm !== undefined,
    weights: r?.approvalAboveWeightKg !== undefined,
    allocation,
    headcount: p.adults + p.children + p.infants,
  };
}

/** Drivers needed at least / allowed at most for the party (`peoplePerVehicle`, `maxVehicles`). */
export function driverRange(pack: ExperiencePack | undefined, headcount: number) {
  const v = pack?.vehicleAllocation;
  if (!v) return { min: 0, max: 0 };
  const min = Math.max(1, Math.ceil(headcount / v.peoplePerVehicle));
  const max = Math.max(min, Math.min(headcount, v.maxVehicles ?? headcount));
  return { min, max };
}

/** «Participant 1 · adulte», «Participant 3 · enfant» (adults, then children, then infants). */
export function participantLabel(i: number, p: Party): string {
  const kind = i < p.adults ? 'adult' : i < p.adults + p.children ? 'child' : 'infant';
  return tx(`participant.${kind}`, { n: i + 1 });
}

export interface CheckoutValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  answers: Record<string, string>;
  ages: string[];
  heights: string[];
  weights: string[];
  drivers: number;
  waiver: boolean;
  terms: boolean;
}

export function checkoutDefaults(user: User | null | undefined, needs: DetailNeeds, drivers: number): CheckoutValues {
  const [first = '', ...rest] = (user?.name ?? '').trim().split(/\s+/);
  const blank = () => Array.from({ length: needs.headcount }, () => '');
  return {
    firstName: first,
    lastName: rest.join(' '),
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    answers: {},
    ages: blank(),
    heights: blank(),
    weights: blank(),
    drivers,
    waiver: false,
    terms: false,
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const wholeNumber = (v: string) => (/^\d{1,3}$/.test(v.trim()) ? Number(v.trim()) : null);
const decimal = (v: string) => (/^\d{1,3}([.,]\d)?$/.test(v.trim()) ? Number(v.trim().replace(',', '.')) : null);

/**
 * The form schema for this option and party: contact (first name, last name, e-mail; phone optional, as the
 * old checkout), the provider's questions, per-participant details with the server's minimums, the waiver
 * when the activity requires it, and the terms.
 */
export function checkoutSchema(e: Experience, pack: ExperiencePack | undefined, p: Party) {
  const needs = detailNeeds(pack, p);
  const req = pack?.requirements;
  const alloc = pack?.vehicleAllocation;
  return z
    .object({
      firstName: z.string().trim().min(1, m('error.firstName')),
      lastName: z.string().trim().min(1, m('error.lastName')),
      email: z.string().trim().regex(EMAIL, m('error.email')),
      phone: z.string(),
      answers: z.record(z.string(), z.string()),
      ages: z.array(z.string()),
      heights: z.array(z.string()),
      weights: z.array(z.string()),
      drivers: z.number(),
      waiver: z.boolean(),
      terms: z.boolean().refine((v) => v, m('error.terms')),
    })
    .superRefine((v, ctx) => {
      for (const q of pack?.questions ?? []) {
        const a = (v.answers[q.key] ?? '').trim();
        const path = ['answers', q.key];
        if (q.required && !a) ctx.addIssue({ code: 'custom', path, message: tx('error.answerRequired') });
        else if (a && q.type === 'select' && !q.choices.includes(a))
          ctx.addIssue({ code: 'custom', path, message: tx('error.answerChoice') });
        else if (a && q.type === 'time' && !HM.test(a))
          ctx.addIssue({ code: 'custom', path, message: tx('error.answerTime') });
        else if (a.length > 1000) ctx.addIssue({ code: 'custom', path, message: tx('error.answerLength') });
      }
      if (e.waiver?.required && !v.waiver)
        ctx.addIssue({ code: 'custom', path: ['waiver'], message: tx('error.waiver') });

      const ages = v.ages.slice(0, needs.headcount).map(wholeNumber);
      if (needs.ages) {
        ages.forEach((age, i) => {
          const path = ['ages', i];
          if (age === null || age > 120) ctx.addIssue({ code: 'custom', path, message: tx('error.age') });
          else if (req?.minAge !== undefined && age < req.minAge)
            ctx.addIssue({ code: 'custom', path, message: tx('error.minAge', { count: req.minAge }) });
          else if (alloc && i < v.drivers && alloc.driverMinAge !== undefined && age < alloc.driverMinAge)
            ctx.addIssue({ code: 'custom', path, message: tx('error.driverMinAge', { count: alloc.driverMinAge }) });
          else if (alloc && i >= v.drivers && alloc.passengerMinAge !== undefined && age < alloc.passengerMinAge)
            ctx.addIssue({ code: 'custom', path, message: tx('error.passengerMinAge', { count: alloc.passengerMinAge }) });
        });
        if (req?.adultCompanion && ages.every((a) => a !== null) && !ages.some((a) => (a ?? 0) >= 18))
          ctx.addIssue({ code: 'custom', path: ['ages', 0], message: tx('error.adultCompanion') });
      }
      if (needs.heights)
        v.heights.slice(0, needs.headcount).forEach((h, i) => {
          const cm = wholeNumber(h);
          const path = ['heights', i];
          if (cm === null) ctx.addIssue({ code: 'custom', path, message: tx('error.height') });
          else if (req?.minHeightCm !== undefined && cm < req.minHeightCm)
            ctx.addIssue({ code: 'custom', path, message: tx('error.minHeight', { cm: req.minHeightCm }) });
        });
      if (needs.weights)
        v.weights.slice(0, needs.headcount).forEach((w, i) => {
          if (decimal(w) === null) ctx.addIssue({ code: 'custom', path: ['weights', i], message: tx('error.weight') });
        });
    });
}

/** Above the option's weight threshold the provider confirms the booking himself (no refusal). */
export const needsProviderReview = (pack: ExperiencePack | undefined, weights: string[]) => {
  const limit = pack?.requirements?.approvalAboveWeightKg;
  return limit !== undefined && weights.some((w) => (decimal(w) ?? 0) > limit);
};

/** The booking request from the valid form (API-ACT-7). */
export function toBookingInput(
  sel: ExperienceSelection,
  pack: ExperiencePack | undefined,
  v: CheckoutValues,
  currency: ExperienceBookingInput['currency'],
  /** Applied Cardnd referral code (the server checks and applies it). */
  coupon?: string,
): ExperienceBookingInput {
  const p: Party = { adults: sel.adults, children: sel.children, infants: sel.infants ?? 0 };
  const needs = detailNeeds(pack, p);
  const ages = needs.ages ? v.ages.slice(0, needs.headcount).map((a) => Number(a.trim())) : undefined;
  const answers: Record<string, string> = {};
  for (const q of pack?.questions ?? []) {
    const a = (v.answers[q.key] ?? '').trim();
    if (a) answers[q.key] = a;
  }
  return {
    selection: sel,
    contact: { firstName: v.firstName.trim(), lastName: v.lastName.trim(), email: v.email.trim(), phone: v.phone.trim() },
    answers,
    waiverAccepted: v.waiver,
    // Collected ages go with the booking (the server checks them only where the option requires them).
    ages,
    heightsCm: needs.heights ? v.heights.slice(0, needs.headcount).map((h) => Number(h.trim())) : undefined,
    weightsKg: needs.weights ? v.weights.slice(0, needs.headcount).map((w) => Number(w.trim().replace(',', '.'))) : undefined,
    vehicleAllocation:
      needs.allocation && ages ? { driverAges: ages.slice(0, v.drivers), passengerAges: ages.slice(v.drivers) } : undefined,
    currency,
    ...(coupon ? { coupon } : {}),
  };
}

/**
 * The quote with an applied Cardnd referral code (« 50 MAD offerts »): a fixed amount off the total, shown as a
 * discount line. The server applies the same amount at booking (it is taken off Cardnd's commission).
 */
export function withReferralCoupon(q: ExperienceQuote, amountMad: number, label: string): ExperienceQuote {
  if (!(amountMad > 0)) return q;
  return {
    ...q,
    lines: [...q.lines, { kind: 'discount', label, amount: amountMad }],
    total: Math.max(0, q.total - amountMad),
  };
}

/** Below the coupon's minimum (rental subtotal in MAD before the discount). */
export const belowCouponMinimum = (q: ExperienceQuote | undefined, minMad: number) => !!q && minMad > 0 && q.total < minMad;

/** Why «Payer» is not available yet (shown above the button, message `blocker.<id>`), in the order the client fixes them. */
export type PayBlocker =
  | 'quote'
  | 'cutoff'
  | 'pickup'
  | 'eligibility'
  | 'day';

export function payBlockers(o: {
  quote: ExperienceQuote | undefined;
  quoteLoading: boolean;
  dayOpen: boolean;
  pickupNeeded: boolean;
  pickupChosen: boolean;
  eligibilityBlocked: boolean;
}): PayBlocker[] {
  const out: PayBlocker[] = [];
  if (!o.dayOpen) out.push('day');
  if (o.eligibilityBlocked) out.push('eligibility');
  if (o.pickupNeeded && !o.pickupChosen) out.push('pickup');
  if (o.quote?.blockedBy === 'cutoff') out.push('cutoff');
  else if (o.quote?.blockedBy === 'pickup_required' && !out.includes('pickup')) out.push('pickup');
  if (!o.quote || o.quoteLoading) out.push('quote');
  return out;
}

/** The pickup is chosen: a listed place, an address the provider confirms, or a located address in the zone. */
export function pickupChosen(pickup: ExperiencePickup | undefined, v: ExperiencePickupChoice | undefined): boolean {
  if (!pickup) return true;
  if (!v) return false;
  if (pickup.coverage === 'place_list') return !!v.placeId;
  if (pickup.coverage === 'on_confirmation') return v.address.trim().length > 0;
  return Number.isFinite(v.lat) && Number.isFinite(v.lng) && v.address.trim().length > 0;
}

/* ── Pickup location without a map provider ── */

/**
 * Coordinates in a Google Maps link (`@31.62,-7.98`, `?q=31.62,-7.98`, `ll=`, `query=`, `!3d31.62!4d-7.98`),
 * so a client can share the hotel's location without an address search service. Null when none is found.
 */
export function coordsFromMapsLink(link: string): { lat: number; lng: number } | null {
  const text = decodeURIComponent(link.trim());
  const pair = (lat: string, lng: string) => {
    const a = Number(lat);
    const b = Number(lng);
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a !== 0 || b !== 0)
      ? { lat: a, lng: b }
      : null;
  };
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`[?&](?:q|ll|query|center|destination)=${num},\\s*${num}`),
    new RegExp(`@${num},${num}`),
    new RegExp(`^${num},\\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m?.[1] && m[2]) {
      const found = pair(m[1], m[2]);
      if (found) return found;
    }
  }
  return null;
}
