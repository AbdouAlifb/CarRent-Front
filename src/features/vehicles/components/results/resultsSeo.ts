import { paths } from '@/app/paths';
import { getT, type PlainKeyOf, type Translate } from '@/i18n';
import { ALL_CATEGORIES, type VehicleSearch, type VehicleSummary } from '@/services/domain';
import { messages } from '../../i18n';
import {
  carCityOf,
  categoryPath,
  cityCategories,
  isMainCity,
  landingCategory,
  legacyCategoryKey,
} from '@/features/landing/cities';
import { categorySlug } from './resultsParams';
import { cityShort } from '../labels';

const ORIGIN = 'https://cardnd.com';
type T = Translate<typeof messages.catalogues.fr>;

/** The server's English category names, labelled in the current language in the title (« Economy » → « Économique »). */
const CATEGORY_LABELS: Record<string, PlainKeyOf<typeof messages>> = {
  // i18n-ignore-start: server category names (as `categorySlug`), matched
  economy: 'seo.category.economy',
  luxury: 'seo.category.luxury',
  'suv-4x4': 'seo.category.suv',
  'luxury-suv': 'seo.category.luxurySuv',
  'van-mpv': 'seo.category.van',
  // i18n-ignore-end
};

/** «14 modèles», or «Plus de 20 modèles» while more pages remain on the server (en «14 models», «More than 20 models»). */
export const resultsCountLabel = (loaded: number, more: boolean, t: T = getT(messages)): string =>
  t(more ? 'modelsMore' : 'models', { count: loaded });

interface ResultsSeoInput {
  search: VehicleSearch;
  category: string;
  /** Path slug of an old category URL (`/listings/listing-grid/<slug>`): canonical = its city × category page, if any. */
  slug?: string;
  list?: VehicleSummary[];
  more: boolean;
  /** The language of the head (default: the current one); the page passes its `useT`. */
  t?: T;
}

/**
 * Canonical path of a results search (Decisions 110, 114): a car search of a city with a landing page points to it,
 * an old category slug to its city × category page when there is one, anything else to the undated results URL.
 * The results page declares it as its canonical, and prerendered links point to it directly (Decision 133).
 */
export function resultsPath(
  search: Pick<VehicleSearch, 'city' | 'kind'>,
  category: string = ALL_CATEGORIES,
  slug?: string,
): string {
  const moto = search.kind === 'moto';
  const query = new URLSearchParams({ city: search.city, ...(search.kind === 'moto' ? { type: 'moto' } : {}) });
  const cityPage = !moto ? carCityOf(search.city) : undefined;
  // An old car category URL (`/listings/listing-grid/<slug>`) points to its city × category page when there is one
  // (Decision 114); any other car slug to the city's own canonical, below.
  const key = slug && !moto ? legacyCategoryKey(slug) : undefined;
  const categoryPage =
    key && cityPage && isMainCity(cityPage) && cityCategories(cityPage).some((c) => c.key === key)
      ? categoryPath(cityPage, landingCategory(key), 'fr')
      : undefined;
  // A city with a landing page (cars, no category) points there (Decision 110); other searches keep the results URL.
  const landing = !moto && (category === ALL_CATEGORIES || slug) ? cityPage : undefined;
  return (
    categoryPage ??
    (moto && slug
      ? `${paths.results}/${encodeURIComponent(slug)}`
      : landing
        ? paths.carCity(landing.slug)
        : `${paths.results}?${query}`)
  );
}

/**
 * Head of the results page (P15, Decision 19): indexable, title with the city and the category (Decision 95), one
 * canonical per city (and kind) or per category slug, so dated and filtered variants collapse onto it, and an
 * ItemList of the vehicles shown.
 */
export function resultsSeo({ search, category, slug, list, more, t = getT(messages) }: ResultsSeoInput) {
  const city = cityShort(search.city);
  const moto = search.kind === 'moto';
  const label = CATEGORY_LABELS[categorySlug(category)];
  const title =
    category !== ALL_CATEGORIES
      ? t(moto ? 'seo.results.motoCategory' : 'seo.results.carCategory', {
          city,
          category: label ? t(label) : category.trim(),
        })
      : t(moto ? 'seo.results.moto' : 'seo.results.car', { city });
  const count = list ? resultsCountLabel(list.length, more, t) : null;
  const description = count
    ? t('seo.results.descriptionCount', { models: count, city })
    : t('seo.results.description', { city });
  const path = resultsPath(search, category, slug);
  const jsonLd = list?.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: title,
        numberOfItems: list.length,
        itemListElement: list.map((v, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: v.name,
          url: `${ORIGIN}${paths.vehicle(v.id)}`,
        })),
      }
    : undefined;
  return { title, description, path, jsonLd };
}
