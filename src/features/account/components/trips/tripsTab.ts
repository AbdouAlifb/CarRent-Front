import { paths } from '@/app/paths';

/** The three lists of «Mes voyages», kept in `?tab=` (absent for «À venir»). */
export type TripsTab = 'up' | 'done' | 'cart';

export const readTripsTab = (value: string | null): TripsTab => (value === 'done' || value === 'cart' ? value : 'up');

export const tripsUrl = (tab: TripsTab) =>
  tab === 'up' ? paths.trips : `${paths.trips}?${new URLSearchParams({ tab })}`;

export const tabId = (tab: TripsTab) => `trips-tab-${tab}`;
export const panelId = (tab: TripsTab) => `trips-panel-${tab}`;
