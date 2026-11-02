import { useCallback, useLayoutEffect, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { paths, paramsToSearch, searchToParams } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { ALL_CATEGORIES, type VehicleFilters, type VehicleSearch } from '@/services/domain';
import { useVehicleCategories } from '@/services/queries';
import { categoryFromSlug, filtersFromParams, filtersToParams, RESULT_CATEGORIES } from './resultsParams';

/**
 * The results page state lives in the URL, so a results link is shareable:
 * - the search (`city`, `type`, dates, times) is merged over the shared search and synced into it
 *   (header pill, search sheet and cards then agree);
 * - the filters (`category` or the legacy path slug, `transmission`, `freeDelivery`, `sort`).
 * Old URLs keep working (P15): `type=bikes`, `transmission=Manual|Automatic`, `pickup`/`return`, sitemap slugs.
 * The category chips are the server's categories for the city (the static list until they load).
 * `apply` rewrites the URL in place (no history entry, no scroll jump).
 */
export function useResultsParams() {
  const { search, update } = useVehicleSearch();
  const location = useLocation();
  const navigate = useNavigate();
  const { categorySlug } = useParams();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const fromUrl = useMemo<Partial<VehicleSearch>>(() => {
    const read = paramsToSearch(params);
    // A category path without `type` (sitemap links) names its own kind: a car category unless it is a moto one.
    if (categorySlug && !read.kind)
      read.kind = categoryFromSlug(categorySlug, RESULT_CATEGORIES.moto) !== ALL_CATEGORIES ? 'moto' : 'car';
    return read;
  }, [params, categorySlug]);
  const effective = useMemo<VehicleSearch>(() => ({ ...search, ...fromUrl }), [search, fromUrl]);
  const categories = useVehicleCategories(effective.kind, effective.city);
  const categoryNames = useMemo<readonly string[]>(
    () =>
      categories.data?.length
        ? [ALL_CATEGORIES, ...categories.data.map((c) => c.category)]
        : RESULT_CATEGORIES[effective.kind],
    [categories.data, effective.kind],
  );
  const filters = useMemo(
    () => filtersFromParams(params, effective.kind, categorySlug, categoryNames),
    [params, effective.kind, categorySlug, categoryNames],
  );

  // Before paint, so the cards never show the previous search's day count.
  useLayoutEffect(() => {
    const keys = Object.keys(fromUrl) as (keyof VehicleSearch)[];
    if (keys.some((k) => fromUrl[k] !== search[k])) update(fromUrl);
  }, [fromUrl, search, update]);

  const apply = useCallback(
    (next: { search?: Partial<VehicleSearch>; filters?: Partial<VehicleFilters> }) => {
      const s = { ...effective, ...next.search };
      const f = { ...filters, ...next.filters };
      if (next.search) update(s);
      // Keep unrelated parameters (e.g. `as`, `mode`); the slug path collapses into `?category=`.
      const own = new Set([
        ...new URLSearchParams(searchToParams({ ...s, delivery: true })).keys(),
        'category',
        'transmission',
        'freeDelivery',
        'sort',
        // Old keys, rewritten into the new ones.
        'pickup',
        'return',
      ]);
      const extra = Object.fromEntries([...params].filter(([k]) => !own.has(k)));
      navigate(
        { pathname: paths.results, search: `?${searchToParams(s, { ...filtersToParams(f), ...extra })}` },
        { replace: true, preventScrollReset: true },
      );
    },
    [effective, filters, params, update, navigate],
  );

  return { search: effective, filters, apply, categoryNames, categorySlug, categories };
}
