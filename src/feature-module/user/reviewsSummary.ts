// Summarising a client's own reviews for the "Mes avis" page.
//
// Extracted from `userreview.tsx` so the arithmetic is testable on its own: the page
// pulls in the dashboard menu, toasts and page CSS, which is a lot of machinery to
// boot for what is really averaging five numbers.
//
// Every rating on this page is one the CLIENT wrote, so "note moyenne" here means
// the average score they GAVE — never a score they received.

import type { Rating } from './types';

/** The five per-criterion scores every Rating carries, in display order. */
export const RATING_CATEGORIES: { key: keyof Rating; label: string }[] = [
  { key: 'carCondition', label: 'État du véhicule' },
  { key: 'cleanliness', label: 'Propreté' },
  { key: 'carPerformance', label: 'Performance' },
  { key: 'service', label: 'Service' },
  { key: 'valueForMoney', label: 'Rapport qualité-prix' },
];

export type ReviewFilter = 'all' | '5' | '4' | 'recent';

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Mean of the numeric values, or `null` when there is nothing to average. */
function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

/**
 * The big number in the summary card: the average of `averageRating` across every
 * review. `null` when the client has written none — the card renders a dash rather
 * than "0,0", which would read as "I rate everything badly".
 */
export function overallAverage(ratings: Rating[] | null | undefined): number | null {
  const values = (ratings || []).map(r => r.averageRating).filter(isNumber);
  return mean(values);
}

export interface CategoryScore {
  key: string;
  label: string;
  /** Mean score out of 5, or `null` if no review carries this criterion. */
  score: number | null;
  /** Width of the bar, as a percentage string ready for CSS. */
  pct: string;
}

/**
 * Per-criterion averages for the breakdown bars.
 *
 * A criterion missing from a rating is skipped rather than counted as zero: older
 * rows predate a field being required, and averaging a missing score as 0 would drag
 * the bar down for a criterion nobody actually rated badly.
 */
export function categoryBreakdown(ratings: Rating[] | null | undefined): CategoryScore[] {
  const list = ratings || [];
  return RATING_CATEGORIES.map(({ key, label }) => {
    const values = list.map(r => (r as any)[key]).filter(isNumber);
    const score = mean(values);
    return {
      key: String(key),
      label,
      score,
      pct: score === null ? '0%' : `${Math.round((score / 5) * 100)}%`,
    };
  });
}

/**
 * Apply a filter chip.
 *
 * `recent` is a SORT, not a subset — it keeps every review and orders it newest
 * first, which is what the chip's label ("Plus récents") promises. The default order
 * is whatever the server returned, so `all` is left untouched.
 */
export function filterReviews(
  ratings: Rating[] | null | undefined,
  filter: ReviewFilter
): Rating[] {
  const list = [...(ratings || [])];
  if (filter === 'recent') {
    return list.sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }
  if (filter === '5') return list.filter(r => Math.round(r.averageRating) === 5);
  if (filter === '4') return list.filter(r => Math.round(r.averageRating) === 4);
  return list;
}

/**
 * What to title a review card with.
 *
 * `brand subBrand`, never `car.name` — that field defaults to "Matricule" on the Car
 * model and holds the registration plate, which is what the old table was showing
 * under a "Car Name" header.
 */
export function vehicleLabel(rating: Rating | null | undefined): string {
  const car: any = rating?.carId;
  const model = [car?.brand, car?.subBrand].filter(Boolean).join(' ').trim();
  if (model) return model;
  // A plate is a poor title but it beats an empty card.
  return car?.name || 'Véhicule';
}

/**
 * "Atlas Cars · Casablanca", collapsing gracefully when either half is missing.
 *
 * The display field is `agencyName`. Agency has **no `name` field** — reading `name`
 * is what left the chat inbox labelling every thread "Agence" — but it is tolerated
 * here in case a caller pre-normalises.
 */
export function agencyLine(rating: Rating | null | undefined): string {
  const car: any = rating?.carId;
  const agency =
    typeof car?.agencyId === 'object' ? car?.agencyId?.agencyName || car?.agencyId?.name : null;
  return [agency, car?.city].filter(Boolean).join(' · ');
}

/** First image of the reviewed car, or `null` — the card falls back to a placeholder. */
export function vehicleImagePath(rating: Rating | null | undefined): string | null {
  const images: any = (rating?.carId as any)?.images;
  return Array.isArray(images) && images.length > 0 ? images[0] : null;
}

/** "12 mars 2026" — the footer line of a card. */
export function formatReviewDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-MA', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "membre depuis juin 2026" in the hero. */
export function memberSince(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-MA', { month: 'long', year: 'numeric' });
}

/** French decimal comma — "4,8", matching the mock and the rest of the fr-MA UI. */
export function formatScore(score: number | null): string {
  if (score === null) return '—';
  return score.toFixed(1).replace('.', ',');
}
