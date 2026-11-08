import type { PlainKeyOf } from '@/i18n';
import { ALL_CATEGORIES, categoryKey, type VehicleFilters, type VehicleKind } from '@/services/domain';
import type { messages } from '../../i18n';

/**
 * Category chips of the results bar, per vehicle kind, until the server's categories load. They are filter
 * values (server category names, never translated); only `ALL_CATEGORIES` is shown translated («Toutes» / «All»).
 */
export const RESULT_CATEGORIES: Record<VehicleKind, readonly string[]> = {
  // i18n-ignore-start: category names as the server stores them (values in state and URLs)
  car: [ALL_CATEGORIES, 'Économique', 'SUV / 4×4', 'Van / MPV', 'Sport', 'Luxe', 'SUV Luxe'],
  moto: [ALL_CATEGORIES, 'Scooter', 'Trail'],
  // i18n-ignore-end
};

export const DEFAULT_FILTERS: VehicleFilters = {
  category: ALL_CATEGORIES,
  transmission: 'all',
  freeDelivery: false,
  sort: 'price-asc',
};

/** Sort options; `label` is a message key of the vehicles catalogue. */
export const SORT_OPTIONS: readonly { value: VehicleFilters['sort']; label: PlainKeyOf<typeof messages> }[] = [
  { value: 'price-asc', label: 'sort.priceAsc' },
  { value: 'price-desc', label: 'sort.priceDesc' },
  { value: 'deposit-asc', label: 'sort.depositAsc' },
];

/** «SUV / 4×4» → «suv-4x4», «Économique» → «economique» (legacy `/listings/listing-grid/:categorySlug`). */
export const categorySlug = (label: string): string =>
  label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/×/g, 'x')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The backend's own slug (`slugify`): «SUV / 4×4» → «suv-44» (the × is dropped, not spelled). */
const serverSlug = (label: string): string =>
  label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Category slugs of the old sitemap (`generate-sitemap.mjs`: economy, standard, luxury, suv-44) and English names,
 * mapped to the category names they may carry. A slug that matches nothing lists every vehicle (P15).
 */
// i18n-ignore-start: category names the server may store (values matched against the server list)
const SLUG_ALIASES: Record<string, readonly string[]> = {
  economy: ['Économique', 'Economy', 'Économie', 'Eco'],
  standard: ['Standard', 'Berline', 'Compacte'],
  luxury: ['Luxe', 'Luxury', 'Premium'],
  'suv-44': ['SUV / 4×4', 'SUV 4×4', 'SUV 4x4', 'SUV'],
  'suv-4x4': ['SUV / 4×4', 'SUV 4×4', 'SUV 4x4', 'SUV'],
};
// i18n-ignore-end

/** A category slug from an old URL → a category name of the list (server names first), or `ALL_CATEGORIES`. */
export function categoryFromSlug(slug: string, names: readonly string[]): string {
  const want = categorySlug(decodeURIComponent(slug));
  const direct = names.find((n) => categorySlug(n) === want || serverSlug(n) === want);
  if (direct) return direct;
  for (const alias of SLUG_ALIASES[want] ?? []) {
    const hit = names.find((n) => categoryKey(n) === categoryKey(alias));
    if (hit) return hit;
  }
  return ALL_CATEGORIES;
}

/**
 * The category of the URL: `?category=` first (any name: categories come from the server), then the path slug.
 * `names` are the categories known for this kind (server list when loaded, else the static chips). The known name
 * is returned as the server spells it (case and surrounding spaces ignored): `?category=Economy` selects «Economy ».
 */
export function categoryFromUrl(
  kind: VehicleKind,
  param: string | null,
  slug: string | undefined,
  names: readonly string[] = RESULT_CATEGORIES[kind],
): string {
  const p = param?.trim();
  if (p) return names.find((n) => categoryKey(n) === categoryKey(p)) ?? p;
  if (slug) return categoryFromSlug(slug, names);
  return ALL_CATEGORIES;
}

// i18n-ignore-start: transmission filter values (French, kept from phase 1: state and URLs)
const TRANSMISSION_PARAM = { Automatique: 'auto', Manuelle: 'manual' } as const;

/** `transmission=` of the new URLs (`auto`, `manual`) and of the old ones (`Automatic`, `Manual`, P15). */
export function transmissionFromParam(t: string | null): VehicleFilters['transmission'] {
  const v = t?.trim().toLowerCase();
  if (v === 'auto' || v === 'automatic' || v === 'automatique') return 'Automatique';
  if (v === 'manual' || v === 'manuelle') return 'Manuelle';
  return 'all';
}
// i18n-ignore-end

/** Filters as read from the URL query. */
export function filtersFromParams(
  params: URLSearchParams,
  kind: VehicleKind,
  slug: string | undefined,
  names?: readonly string[],
): VehicleFilters {
  const sort = SORT_OPTIONS.find((o) => o.value === params.get('sort'))?.value ?? DEFAULT_FILTERS.sort;
  return {
    category: categoryFromUrl(kind, params.get('category'), slug, names),
    transmission: transmissionFromParam(params.get('transmission')),
    freeDelivery: params.get('freeDelivery') === '1' || params.get('freeDelivery') === 'true',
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
