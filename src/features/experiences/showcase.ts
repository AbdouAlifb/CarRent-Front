import type { ExperienceSummary } from '@/services/domain';

/**
 * Up to three experiences for the hero card: priced ones first (a card without a price reads as broken), then
 * the most rated, then the server order. Experiences without a photo are left out.
 */
export function pickExperienceShowcase(list: ExperienceSummary[]): ExperienceSummary[] {
  const rank = (e: ExperienceSummary) => (e.fromPrice === null ? 1 : 0);
  return list
    .filter((e) => e.image)
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rank(a.e) - rank(b.e) || (b.e.rating?.count ?? 0) - (a.e.rating?.count ?? 0) || a.i - b.i)
    .slice(0, 3)
    .map(({ e }) => e);
}
