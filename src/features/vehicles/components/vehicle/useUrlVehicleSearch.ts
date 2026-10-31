import { useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { paramsToSearch, searchToParams } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import type { VehicleSearch } from '@/services/domain';

/**
 * The vehicle search of a page whose URL carries it (vehicle page, checkout).
 * - The URL wins: its valid fields are merged over the shared search, and synced into it.
 * - `apply(patch)` changes the shared search and rewrites the URL in place (no new history entry),
 *   keeping any other query parameter (e.g. `as`, `mode`).
 */
export function useUrlVehicleSearch() {
  const { search, update } = useVehicleSearch();
  const location = useLocation();
  const navigate = useNavigate();
  const fromUrl = useMemo(() => paramsToSearch(new URLSearchParams(location.search)), [location.search]);
  const effective = useMemo<VehicleSearch>(() => ({ ...search, ...fromUrl }), [search, fromUrl]);

  // Only when the URL changes: the header pill and the search sheet then show the same search.
  useEffect(() => {
    if (Object.keys(fromUrl).length) update(fromUrl);
  }, [fromUrl, update]);

  const apply = useCallback(
    (patch: Partial<VehicleSearch>) => {
      const next = { ...effective, ...patch };
      update(next);
      const searchKeys = new Set(new URLSearchParams(searchToParams({ ...next, delivery: true })).keys());
      const extra = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => !searchKeys.has(k)));
      navigate(
        { pathname: location.pathname, search: `?${searchToParams(next, extra)}` },
        { replace: true, preventScrollReset: true },
      );
    },
    [effective, update, location.pathname, location.search, navigate],
  );

  return { search: effective, apply };
}
