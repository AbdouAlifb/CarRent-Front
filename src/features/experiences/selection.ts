/*
 * The experience booking selection (date, pack, participants, options) and its URL form.
 * The detail page keeps it in its own URL (so sign-in and «back» restore it) and passes the same
 * params to the checkout page.
 */
import { addDays, parseISO } from 'date-fns';
import { paths } from '@/app/paths';
import { today, toISODate } from '@/lib/clock';
import type { Experience, ExperienceDay, ExperienceSelection } from '@/services/domain';

/** Without a searched date, the date strip starts about three weeks out, like the default vehicle search. */
const DEFAULT_LEAD_DAYS = 20;
export const STRIP_DAYS = 5;

export const defaultStripStart = (): string => toISODate(addDays(today(), DEFAULT_LEAD_DAYS));

const KEYS = { date: 'date', pack: 'pack', adults: 'adults', children: 'children', addons: 'options' } as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** What the URL says, before it is checked against the experience. */
export interface SelectionDraft {
  date: string | null;
  packId: string | null;
  adults: number | null;
  children: number | null;
  addonIds: string[];
}

const int = (v: string | null): number | null => (v !== null && /^\d{1,3}$/.test(v) ? Number(v) : null);

export function readSelection(params: URLSearchParams): SelectionDraft {
  const date = params.get(KEYS.date);
  const addons = params.get(KEYS.addons);
  return {
    date: date && ISO.test(date) ? date : null,
    packId: params.get(KEYS.pack),
    adults: int(params.get(KEYS.adults)),
    children: int(params.get(KEYS.children)),
    addonIds: addons ? addons.split(',').filter(Boolean) : [],
  };
}

export function selectionParams(sel: Omit<ExperienceSelection, 'experienceId'>): URLSearchParams {
  const p = new URLSearchParams({
    [KEYS.date]: sel.date,
    [KEYS.pack]: sel.packId,
    [KEYS.adults]: String(sel.adults),
    [KEYS.children]: String(sel.children),
  });
  if (sel.addonIds.length) p.set(KEYS.addons, sel.addonIds.join(','));
  return p;
}

/** Children are priced only when the supplier sets a child price and the price is not per group. */
export const childrenAllowed = (e: Experience): boolean => e.childPrice !== null && e.pricing !== 'per_group';

/** The pack shown first: the one marked popular, else the first. */
export const defaultPack = (e: Experience) => e.packs.find((p) => p.popular) ?? e.packs[0];

/**
 * Applies the experience's rules to a draft: a known pack, 1 to `maxGroup` participants,
 * children only when allowed, known options. The date is resolved separately (it needs the days).
 */
export function resolveSelection(e: Experience, d: SelectionDraft, date: string): ExperienceSelection {
  const pack = e.packs.find((p) => p.id === d.packId) ?? defaultPack(e);
  const max = Math.max(1, e.maxGroup);
  const adults = Math.min(max, Math.max(1, d.adults ?? Math.min(2, max)));
  const children = childrenAllowed(e) ? Math.min(max - adults, Math.max(0, d.children ?? 0)) : 0;
  const addonIds = e.addons.filter((a) => d.addonIds.includes(a.id)).map((a) => a.id);
  return { experienceId: e.id, date, packId: pack?.id ?? '', adults, children, addonIds };
}

/** The first day of the strip: the searched date, or the default; moved so a chosen date stays visible. */
export function stripStart(searched: string | null, chosen: string | null): string {
  const from = searched ?? defaultStripStart();
  if (!chosen) return from;
  const last = toISODate(addDays(parseISO(from), STRIP_DAYS - 1));
  return chosen < from || chosen > last ? chosen : from;
}

/** The chosen day when it is bookable, else the first bookable day of the strip. */
export function resolveDate(days: ExperienceDay[], chosen: string | null): string | null {
  const ok = days.find((d) => d.date === chosen && d.available);
  return ok?.date ?? days.find((d) => d.available)?.date ?? null;
}

export const detailUrl = (sel: ExperienceSelection) => `${paths.experience(sel.experienceId)}?${selectionParams(sel)}`;
export const checkoutUrl = (sel: ExperienceSelection) =>
  `${paths.experienceCheckout(sel.experienceId)}?${selectionParams(sel)}`;

/** «2 personnes», «1 personne». */
export const peopleLabel = (n: number) => `${n} ${n > 1 ? 'personnes' : 'personne'}`;
