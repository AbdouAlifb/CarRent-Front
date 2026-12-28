import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { prerenderToday, today, toISODate } from '@/lib/clock';
import { useHydrated } from '@/lib/hooks/useHydrated';
import { billableDays } from '@/lib/rental';
import type { VehicleSearch } from '@/services/domain';
import { readStored, writeStored } from '@/services/storage';
import { defaultVehicleSearch } from './defaults';

interface VehicleSearchState {
  search: VehicleSearch;
  /** Merges a partial update (e.g. from URL params or the search sheet). */
  update: (patch: Partial<VehicleSearch>) => void;
  /** Billable days, display only (the quote is the price of record). */
  days: number;
  /**
   * False while a prerendered page renders or hydrates with the build day's default search, true once the search is
   * the visitor's. Links that would carry the search use clean URLs until then (`useSearchLinks`, Decision 133).
   */
  settled: boolean;
}

const Ctx = createContext<VehicleSearchState | null>(null);

function isValid(s: VehicleSearch) {
  return s.start >= toISODate(today()) && s.end > s.start;
}

/** The visitor's search: the stored one while still valid, else today's default. */
function initialSearch(): VehicleSearch {
  const stored = readStored<VehicleSearch | null>('vehicleSearch', null);
  return stored && isValid(stored) ? stored : defaultVehicleSearch();
}

/**
 * The current vehicle search, shared by the header pill, the search sheet, results, vehicle page and checkout.
 *
 * A prerendered page is rendered at build time, and hydrated, with the build day's default search (`settled: false`):
 * the visitor's own search replaces it in the render that follows hydration, or is the base of an earlier `update`
 * (a page that applies its URL on mount). It is stored only once settled. Everywhere else it is the visitor's from
 * the start.
 */
export function VehicleSearchProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const [{ search, settled }, setState] = useState(() =>
    hydrated
      ? { search: initialSearch(), settled: true }
      : { search: defaultVehicleSearch(prerenderToday()), settled: false },
  );
  // Hydrated: the visitor's search, before anything renders with the build day's one again.
  if (hydrated && !settled) setState({ search: initialSearch(), settled: true });
  useEffect(() => {
    if (settled) writeStored('vehicleSearch', search);
  }, [search, settled]);
  const update = useCallback(
    (patch: Partial<VehicleSearch>) =>
      setState((s) => ({ search: { ...(s.settled ? s.search : initialSearch()), ...patch }, settled: true })),
    [],
  );
  const days = billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const value = useMemo(() => ({ search, update, days, settled }), [search, update, days, settled]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useVehicleSearch(): VehicleSearchState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useVehicleSearch must be used inside <VehicleSearchProvider>');
  return ctx;
}
