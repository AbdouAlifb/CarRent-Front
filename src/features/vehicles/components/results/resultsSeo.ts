import { paths } from '@/app/paths';
import { getT, type Translate } from '@/i18n';
import { ALL_CATEGORIES, type VehicleSearch, type VehicleSummary } from '@/services/domain';
import { messages } from '../../i18n';
import { carCityOf } from '@/features/landing/cities';
import { cityShort } from '../labels';

const ORIGIN = 'https://cardnd.com';
type T = Translate<typeof messages.catalogues.fr>;

/** «14 modèles», or «Plus de 20 modèles» while more pages remain on the server (en «14 models», «More than 20 models»). */
export const resultsCountLabel = (loaded: number, more: boolean, t: T = getT(messages)): string =>
  t(more ? 'modelsMore' : 'models', { count: loaded });

interface ResultsSeoInput {
  search: VehicleSearch;
  category: string;
  /** Path slug of an old category URL (`/listings/listing-grid/<slug>`), kept as the canonical. */
  slug?: string;
  list?: VehicleSummary[];
  more: boolean;
  /** The language of the head (default: the current one); the page passes its `useT`. */
  t?: T;
}

/**
 * Head of the results page (P15, Decision 19): indexable, title with the city and the category (Decision 95), one
 * canonical per city (and kind) or per category slug, so dated and filtered variants collapse onto it, and an
 * ItemList of the vehicles shown.
 */
export function resultsSeo({ search, category, slug, list, more, t = getT(messages) }: ResultsSeoInput) {
  const city = cityShort(search.city);
  const moto = search.kind === 'moto';
  const title =
    category !== ALL_CATEGORIES
      ? t(moto ? 'seo.results.motoCategory' : 'seo.results.carCategory', { city, category })
      : t(moto ? 'seo.results.moto' : 'seo.results.car', { city });
  const count = list ? resultsCountLabel(list.length, more, t) : null;
  const description = count
    ? t('seo.results.descriptionCount', { models: count, city })
    : t('seo.results.description', { city });
  const query = new URLSearchParams({ city: search.city, ...(search.kind === 'moto' ? { type: 'moto' } : {}) });
  // A city with a landing page (cars, no category) points there (Decision 109); other searches keep the results URL.
  const landing = !slug && !moto && category === ALL_CATEGORIES ? carCityOf(search.city) : undefined;
  const path = landing
    ? paths.carCity(landing.slug)
    : slug
      ? `${paths.results}/${encodeURIComponent(slug)}`
      : `${paths.results}?${query}`;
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
