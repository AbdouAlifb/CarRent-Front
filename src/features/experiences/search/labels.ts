import { formatDayShort } from '@/lib/format';
import type { ExperienceFilters } from '@/services/domain';

export const DURATION_LABELS: Record<ExperienceFilters['duration'], string> = {
  '': 'Toutes durées',
  court: '< 1h',
  moyen: '1 – 3h',
  long: '3 – 6h',
  journee: '+ 6h',
};
export const DURATIONS: ExperienceFilters['duration'][] = ['', 'court', 'moyen', 'long', 'journee'];

/** «Marrakech · ven. 13 nov.» or «Marrakech · Dates flexibles». */
export const experienceSummaryTitle = (f: ExperienceFilters) =>
  `${f.city} · ${f.date ? formatDayShort(f.date) : 'Dates flexibles'}`;
/** «Toutes les catégories · 1 – 3h». */
export const experienceSummarySub = (f: ExperienceFilters) =>
  `${f.category === 'Toutes' ? 'Toutes les catégories' : f.category}${f.duration ? ` · ${DURATION_LABELS[f.duration]}` : ''}`;
