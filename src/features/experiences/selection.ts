/*
 * The experience booking selection (option, date, departure time, participants, add-ons) and its URL form,
 * plus the pure booking rules of the legacy checkout (AC-05 bounds and slot match, AC-04 eligibility key).
 * The detail page keeps the selection in its own URL (so sign-in and «back» restore it) and passes the same
 * params to the checkout page. Old links (`date`, `time`, `pax`, `opt`) are read as aliases.
 */
import { addDays, parseISO } from 'date-fns';
import { paths } from '@/app/paths';
import { liveT, ns } from '@/i18n';
import { today, toISODate } from '@/lib/clock';
import type {
  Experience,
  ExperienceDay,
  ExperiencePack,
  ExperienceSelection,
  ExperienceSlot,
  ParticipantBounds,
} from '@/services/domain';
import { messages } from './i18n';

/* Labels in the current language: they run at render, in components that re-render on a language change. */
const tx = liveT(messages);
const tl = liveT(ns.labels);

/** Without a searched date, the date strip starts about three weeks out, like the default vehicle search. */
const DEFAULT_LEAD_DAYS = 20;
export const STRIP_DAYS = 5;

export const defaultStripStart = (): string => toISODate(addDays(today(), DEFAULT_LEAD_DAYS));

const KEYS = {
  date: 'date',
  time: 'time',
  pack: 'pack',
  adults: 'adults',
  children: 'children',
  infants: 'infants',
  addons: 'options',
} as const;
/** Keys of the old checkout links (ROUTES §3 expCheckout): `opt` = option id, `pax` = participants. */
const LEGACY = { pack: 'opt', pax: 'pax' } as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What the URL says, before it is checked against the experience. */
export interface SelectionDraft {
  date: string | null;
  time: string | null;
  packId: string | null;
  adults: number | null;
  children: number | null;
  infants: number | null;
  addonIds: string[];
}

const int = (v: string | null): number | null => (v !== null && /^\d{1,3}$/.test(v) ? Number(v) : null);

export function readSelection(params: URLSearchParams): SelectionDraft {
  const date = params.get(KEYS.date);
  const time = params.get(KEYS.time);
  const addons = params.get(KEYS.addons);
  const adults = int(params.get(KEYS.adults));
  return {
    date: date && ISO.test(date.slice(0, 10)) ? date.slice(0, 10) : null,
    time: time && HM.test(time) ? time : null,
    packId: params.get(KEYS.pack) || params.get(LEGACY.pack) || null,
    // `pax` (old links) is the party size: read as adults when `adults` is absent.
    adults: adults ?? int(params.get(LEGACY.pax)),
    children: int(params.get(KEYS.children)),
    infants: int(params.get(KEYS.infants)),
    addonIds: addons ? addons.split(',').filter(Boolean) : [],
  };
}

type UrlSelection = Pick<
  ExperienceSelection,
  'date' | 'time' | 'packId' | 'adults' | 'children' | 'infants' | 'addonIds'
>;

/** The new keys only (old keys are read, never written). */
export function selectionParams(sel: UrlSelection): URLSearchParams {
  const p = new URLSearchParams({ [KEYS.date]: sel.date });
  if (sel.time) p.set(KEYS.time, sel.time);
  p.set(KEYS.pack, sel.packId);
  p.set(KEYS.adults, String(sel.adults));
  p.set(KEYS.children, String(sel.children));
  if (sel.infants) p.set(KEYS.infants, String(sel.infants));
  if (sel.addonIds.length) p.set(KEYS.addons, sel.addonIds.join(','));
  return p;
}

/** Children are priced only when the supplier sets a child price and the price is not per group. */
export const childrenAllowed = (e: Experience): boolean => e.childPrice !== null && e.pricing !== 'per_group';

/**
 * The pack selected first: the server's reference option (`defaultPackId`, legacy `defaultOption`: the option the
 * «dès» price is computed on), else the one marked popular (its default option), else the first.
 */
export const defaultPack = (e: Experience) =>
  (e.defaultPackId ? e.packs.find((p) => p.id === e.defaultPackId) : undefined) ??
  e.packs.find((p) => p.popular) ??
  e.packs[0];

/* ── Participants (AC-05) ── */

/** Adults + children the option takes; the experience's own maximum when the option says nothing. */
export const packBounds = (e: Experience, pack: ExperiencePack | undefined): ParticipantBounds =>
  pack?.bounds ?? { min: 1, max: Math.max(1, e.maxGroup), fixed: e.maxGroup === 1 };

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export interface Party {
  adults: number;
  children: number;
  infants: number;
}

/**
 * The party clamped to the option (legacy: «the headcount is clamped to the bounds on change»):
 * at least one adult; adults + children (the seats the server counts) within [min, max]; infants
 * (free, no seat) only when the option takes them, and the whole party never above max.
 */
export function clampParty(e: Experience, pack: ExperiencePack | undefined, d: Partial<Party>): Party {
  const b = packBounds(e, pack);
  let adults = clamp(d.adults ?? Math.min(Math.max(2, b.min), b.max), 1, b.max);
  const children = childrenAllowed(e) ? clamp(d.children ?? 0, 0, b.max - adults) : 0;
  if (adults + children < b.min) adults = Math.min(b.max - children, b.min - children);
  const infants = pack?.infants ? clamp(d.infants ?? 0, 0, b.max - adults - children) : 0;
  return { adults, children, infants };
}

/** Limits of each stepper for the current party (the other counts stay as they are). */
export function stepperLimits(e: Experience, pack: ExperiencePack | undefined, p: Party) {
  const b = packBounds(e, pack);
  return {
    adults: { min: Math.max(1, b.min - p.children), max: Math.max(1, b.max - p.children - p.infants) },
    children: { min: Math.max(0, b.min - p.adults), max: Math.max(0, b.max - p.adults - p.infants) },
    infants: { min: 0, max: Math.max(0, b.max - p.adults - p.children) },
  };
}

/** «De 2 à 6 personnes», «4 personnes», or nothing when the option takes the experience's usual group. */
export function boundsLabel(e: Experience, pack: ExperiencePack): string | null {
  const b = packBounds(e, pack);
  if (b.fixed) return peopleLabel(b.min);
  if (b.min <= 1 && b.max >= e.maxGroup) return null;
  return b.min <= 1 ? tx('bounds.upTo', { count: b.max }) : tx('bounds.range', { min: b.min, count: b.max });
}

/* ── Departures (slots, AC-05) ── */

/** Open departures of an option: its own slots and those valid for any option. */
const forPack = (slots: ExperienceSlot[], packId: string) =>
  slots.filter((s) => s.packId === null || s.packId === packId || packId === 'default');

const fits = (s: ExperienceSlot, seats: number) => s.seatsLeft === null || s.seatsLeft >= seats;

/**
 * The date strip from the server's slots: a day is bookable when one of the option's departures still has
 * room for the party; «peu de places» when every such departure has 3 seats or fewer; its times sorted, unique.
 */
export function daysFromSlots(
  slots: ExperienceSlot[],
  from: string,
  count: number,
  packId: string,
  seats: number,
): ExperienceDay[] {
  const mine = forPack(slots, packId);
  return Array.from({ length: count }, (_, i) => {
    const date = toISODate(addDays(parseISO(from), i));
    const open = mine.filter((s) => s.date === date && fits(s, Math.max(1, seats)));
    const capped = open.every((s) => s.seatsLeft !== null);
    const most = Math.max(0, ...open.map((s) => s.seatsLeft ?? 0));
    return {
      date,
      available: open.length > 0,
      low: open.length > 0 && capped && most <= 3,
      times: [...new Set(open.map((s) => s.time))].sort(),
    };
  });
}

/** The chosen day when it is bookable, else the first bookable day of the strip. */
export function resolveDate(days: ExperienceDay[], chosen: string | null): string | null {
  const ok = days.find((d) => d.date === chosen && d.available);
  return ok?.date ?? days.find((d) => d.available)?.date ?? null;
}

/** The chosen departure when the day has it, else the day's first one (legacy default time). */
export function resolveTime(day: ExperienceDay | undefined, chosen: string | null): string | undefined {
  const times = day?.times ?? [];
  return chosen && times.includes(chosen) ? chosen : times[0];
}

/** The first day of the strip: the searched date, or the default; moved so a chosen date stays visible. */
export function stripStart(searched: string | null, chosen: string | null): string {
  const from = searched ?? defaultStripStart();
  if (!chosen) return from;
  const last = toISODate(addDays(parseISO(from), STRIP_DAYS - 1));
  return chosen < from || chosen > last ? chosen : from;
}

export const stripEnd = (from: string) => toISODate(addDays(parseISO(from), STRIP_DAYS - 1));

/**
 * Applies the experience's rules to a draft: a known pack, the party clamped to the option, add-ons the
 * option offers. The date and time are resolved separately (they need the slots).
 */
export function resolveSelection(
  e: Experience,
  d: SelectionDraft,
  date: string,
  time?: string,
): ExperienceSelection {
  const pack = e.packs.find((p) => p.id === d.packId) ?? defaultPack(e);
  const party = clampParty(e, pack, {
    adults: d.adults ?? undefined,
    children: d.children ?? undefined,
    infants: d.infants ?? undefined,
  });
  const offered = pack?.addonIds;
  const addonIds = e.addons
    .filter((a) => d.addonIds.includes(a.id) && (!offered || offered.includes(a.id)))
    .map((a) => a.id);
  return { experienceId: e.id, date, time, packId: pack?.id ?? '', ...party, addonIds };
}

/** Switching option resets what belonged to the old one (legacy: pickup, answers, ages and add-ons). */
export function switchPack(sel: ExperienceSelection, packId: string): ExperienceSelection {
  return { ...sel, packId, addonIds: [], pickup: undefined, grantId: undefined };
}

/* ── URLs ── */

/** The detail page: the canonical public URL when the experience has one (P6/P10), else `/activities/details/:id`. */
export const detailPath = (e: Pick<Experience, 'id' | 'path'>) => e.path ?? paths.experience(e.id);
export const detailUrl = (e: Pick<Experience, 'id' | 'path'>, sel: UrlSelection) =>
  `${detailPath(e)}?${selectionParams(sel)}`;
export const checkoutUrl = (sel: ExperienceSelection) =>
  `${paths.experienceCheckout(sel.experienceId)}?${selectionParams(sel)}`;

/* ── Free-entry request (AC-04, L10) ── */

/**
 * `localStorage` key of a free-entry request, byte for byte the old site's (STORAGE L10):
 * `activity-eligibility:` + JSON of `[activityId, optionId, enabled, date, {adults, children, infants}]`.
 */
export function eligibilityStorageKey(sel: Pick<ExperienceSelection, 'experienceId' | 'packId' | 'date'> & Party) {
  const party = { adults: sel.adults, children: sel.children, infants: sel.infants };
  return `activity-eligibility:${JSON.stringify([sel.experienceId, sel.packId, true, sel.date, party])}`;
}

/* ── Labels ── */

/** «2 personnes», «1 personne». */
export const peopleLabel = (n: number) => tx('people', { count: n });

/** «2 adultes · 1 enfant · 1 bébé» (per group: «3 passagers»). */
export function partyLabel(e: Experience, p: Party): string {
  const infants = p.infants ? tl('participants.count.infant', { count: p.infants }) : '';
  if (e.pricing === 'per_group') {
    const base = tx('party.passengers', { count: p.adults + p.children });
    return infants ? `${base} · ${infants}` : base;
  }
  return [
    tx('party.adults', { count: p.adults }),
    p.children ? tl('participants.count.child', { count: p.children }) : '',
    infants,
  ]
    .filter(Boolean)
    .join(' · ');
}
