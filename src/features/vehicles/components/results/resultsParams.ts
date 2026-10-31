import type { VehicleFilters, VehicleKind } from '@/services/domain';

/** Category chips of the results bar, per vehicle kind. */
export const RESULT_CATEGORIES: Record<VehicleKind, readonly string[]> = {
  car: ['Toutes', 'Économique', 'SUV / 4×4', 'Van / MPV', 'Sport', 'Luxe', 'SUV Luxe'],
  moto: ['Toutes', 'Scooter', 'Trail'],
};

export const DEFAULT_FILTERS: VehicleFilters = {
  category: 'Toutes',
  transmission: 'all',
  freeDelivery: false,
  sort: 'price-asc',
};

export const SORT_OPTIONS: readonly { value: VehicleFilters['sort']; label: string }[] = [
  { value: 'price-asc', label: 'Prix croissant' },
  { value: 'price-desc', label: 'Prix décroissant' },
  { value: 'deposit-asc', label: 'Caution la plus basse' },
];

/** «SUV / 4×4» → «suv-4x4», «Économique» → «economique» (legacy `/listings/listing-grid/:categorySlug`). */
export const categorySlug = (label: string): string =>
  label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/×/g, 'x')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The category of the URL (`?category=` first, then the path slug), if it exists for this kind. */
export function categoryFromUrl(kind: VehicleKind, param: string | null, slug: string | undefined): string {
  const list = RESULT_CATEGORIES[kind];
  if (param && list.includes(param)) return param;
  if (slug) return list.find((c) => categorySlug(c) === categorySlug(slug)) ?? 'Toutes';
  return 'Toutes';
}

const TRANSMISSION_PARAM = { Automatique: 'auto', Manuelle: 'manual' } as const;

/** Filters as read from the URL query. */
export function filtersFromParams(
  params: URLSearchParams,
  kind: VehicleKind,
  slug: string | undefined,
): VehicleFilters {
  const t = params.get('transmission');
  const sort = SORT_OPTIONS.find((o) => o.value === params.get('sort'))?.value ?? DEFAULT_FILTERS.sort;
  return {
    category: categoryFromUrl(kind, params.get('category'), slug),
    transmission:
      t === TRANSMISSION_PARAM.Automatique ? 'Automatique' : t === TRANSMISSION_PARAM.Manuelle ? 'Manuelle' : 'all',
    freeDelivery: params.get('freeDelivery') === '1',
    sort,
  };
}

/** Query parameters for the non-default filters (the URL stays short and shareable). */
export function filtersToParams(f: VehicleFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.category !== DEFAULT_FILTERS.category) out.category = f.category;
  if (f.transmission !== 'all') out.transmission = TRANSMISSION_PARAM[f.transmission];
  if (f.freeDelivery) out.freeDelivery = '1';
  if (f.sort !== DEFAULT_FILTERS.sort) out.sort = f.sort;
  return out;
}

/** Badge count of the filter button (the category has its own chips). */
export const activeFilterCount = (f: VehicleFilters): number =>
  (f.transmission !== 'all' ? 1 : 0) + (f.freeDelivery ? 1 : 0) + (f.sort !== DEFAULT_FILTERS.sort ? 1 : 0);
