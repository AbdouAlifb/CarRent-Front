import { useMemo } from 'react';
import { paths, resultsUrl, vehicleUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { ALL_CATEGORIES, type VehicleSearch } from '@/services/domain';
import { categorySlug } from './components/results/resultsParams';
import { resultsPath } from './components/results/resultsSeo';

export interface SearchLinks {
  /** A vehicle page, with the visitor's search once settled. */
  vehicle: (id: string, search?: VehicleSearch) => string;
  /** The results of a search (and category), with the visitor's dates once settled. */
  results: (search: VehicleSearch, category?: string) => string;
}

/**
 * Pure: the links of the vehicle search (Decision 133). Settled (the visitor's search): the dated URLs, as before.
 * Not settled (a prerendered page, rendered at build time and hydrated with the build day's default search): the
 * canonical URLs, without the build day's city and dates, so the HTML search engines read links each car page by its
 * canonical URL and each list by its landing page. Hydration renders the same links, then the settled render swaps
 * in the visitor's.
 */
export function searchLinks(current: VehicleSearch, settled: boolean): SearchLinks {
  if (settled)
    return {
      vehicle: (id, search = current) => vehicleUrl(id, search),
      results: (search, category) => resultsUrl(search, category),
    };
  return {
    vehicle: (id) => paths.vehicle(id),
    results: (search, category) =>
      category && category !== ALL_CATEGORIES
        ? resultsPath(search, ALL_CATEGORIES, categorySlug(category))
        : resultsPath(search),
  };
}

/** `searchLinks` for the current vehicle search. */
export function useSearchLinks(): SearchLinks {
  const { search, settled } = useVehicleSearch();
  return useMemo(() => searchLinks(search, settled), [search, settled]);
}
