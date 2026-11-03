/*
 * «Mes avis» arithmetic (port of the legacy reviewsSummary.ts): every review here is one the client WROTE,
 * so the average is the score they gave. Missing criteria are skipped, never counted as 0.
 */
import type { Review, VehicleRatingCriterion } from '@/services/domain';
import type { AccountKey } from '../../i18n';

/** `label`: the message key of each criterion. */
export const REVIEW_CATEGORIES: readonly { key: VehicleRatingCriterion; label: AccountKey }[] = [
  { key: 'carCondition', label: 'criterion.carCondition' },
  { key: 'cleanliness', label: 'criterion.cleanliness' },
  { key: 'carPerformance', label: 'criterion.carPerformance' },
  { key: 'service', label: 'criterion.service' },
  { key: 'valueForMoney', label: 'criterion.valueForMoney' },
];

export type ReviewFilter = 'all' | '5' | '4' | 'recent';

/** The chips, in order; their labels are `reviews.filter.<id>`. */
export const REVIEW_FILTERS: readonly ReviewFilter[] = ['all', '5', '4', 'recent'];

export const REVIEWS_PAGE = 6;

const mean = (v: number[]): number | null => (v.length ? v.reduce((a, n) => a + n, 0) / v.length : null);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** The big number: average of the reviews' averages; null without reviews (a dash, not «0,0»). */
export const overallAverage = (list: Review[]): number | null => mean(list.map((r) => r.average).filter(isNum));

export interface CategoryScore {
  key: string;
  label: AccountKey;
  score: number | null;
  /** Bar width, 0–100. */
  pct: number;
}

export function categoryBreakdown(list: Review[]): CategoryScore[] {
  return REVIEW_CATEGORIES.map(({ key, label }) => {
    const score = mean(list.map((r) => r.scores[key]).filter(isNum));
    return { key, label, score, pct: score === null ? 0 : Math.round((score / 5) * 100) };
  });
}

/** `recent` sorts (newest first) and keeps every review; `5` / `4` keep the rounded score. */
export function filterReviews(list: Review[], filter: ReviewFilter): Review[] {
  if (filter === 'recent') return [...list].sort((a, b) => Date.parse(b.createdAt || '0') - Date.parse(a.createdAt || '0'));
  if (filter === '5') return list.filter((r) => Math.round(r.average) === 5);
  if (filter === '4') return list.filter((r) => Math.round(r.average) === 4);
  return list;
}

/** «4,6» (en «4.6»), «—»: `fixed` is the language's fixed-decimals format (`useFormat().fixed`). */
export const formatScore = (n: number | null, fixed: (n: number, digits: number) => string): string =>
  n === null ? '—' : fixed(n, 1);
