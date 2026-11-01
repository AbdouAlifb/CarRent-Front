import type { ExperienceFilters, ExperienceSelection, VehicleFilters, VehicleKind, VehicleSearch } from '../domain';

/** Query keys in one place, so mutations can invalidate precisely. */
export const qk = {
  config: ['config'] as const,
  session: ['session'] as const,
  cities: (kind: VehicleKind) => ['cities', kind] as const,
  experienceCities: ['cities', 'experiences'] as const,
  destinations: ['destinations'] as const,
  vehicleSearch: (s: VehicleSearch, f: VehicleFilters) => ['vehicles', 'search', s, f] as const,
  categories: (kind: VehicleKind, city: string) => ['vehicles', 'categories', kind, city] as const,
  featured: (city: string) => ['vehicles', 'featured', city] as const,
  vehicle: (id: string) => ['vehicles', id] as const,
  similar: (id: string) => ['vehicles', id, 'similar'] as const,
  quote: (id: string, s: VehicleSearch) => ['vehicles', id, 'quote', s] as const,
  availability: (id: string, start: string, end: string, pickupTime?: string, returnTime?: string) =>
    ['vehicles', id, 'availability', start, end, pickupTime ?? '', returnTime ?? ''] as const,
  refund: (start: string, time: string) => ['refund', start, time] as const,
  experiences: (f: ExperienceFilters) => ['experiences', f] as const,
  experienceCategories: (city: string) => ['experiences', 'categories', city] as const,
  experience: (id: string) => ['experiences', 'one', id] as const,
  experienceDays: (id: string, from: string) => ['experiences', 'one', id, 'days', from] as const,
  experienceQuote: (s: ExperienceSelection) => ['experiences', 'quote', s] as const,
  booking: (id: string) => ['bookings', id] as const,
  agency: (slug: string) => ['agencies', slug] as const,
  blog: ['blog'] as const,
  blogPost: (id: string) => ['blog', id] as const,
  trips: ['trips'] as const,
  carts: ['carts'] as const,
  favourites: ['favourites'] as const,
  favouriteIds: ['favourites', 'ids'] as const,
  stats: ['profile', 'stats'] as const,
  threads: ['threads'] as const,
};
