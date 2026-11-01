import { paths } from '@/app/paths';
import type { VehicleSearch, VehicleSummary } from '@/services/domain';
import { cityShort, modelsLabel } from '../labels';

const ORIGIN = 'https://cardnd.com';

/** «14 modèles», or «Plus de 20 modèles» while more pages remain on the server. */
export const resultsCountLabel = (loaded: number, more: boolean): string =>
  more ? `Plus de ${modelsLabel(loaded)}` : modelsLabel(loaded);

interface ResultsSeoInput {
  search: VehicleSearch;
  category: string;
  /** Path slug of an old category URL (`/listings/listing-grid/<slug>`), kept as the canonical. */
  slug?: string;
  list?: VehicleSummary[];
  more: boolean;
}

/**
 * Head of the results page (P15, Decision 19): indexable, French title with the city and the category, one
 * canonical per city (and kind) or per category slug, so dated and filtered variants collapse onto it, and an
 * ItemList of the vehicles shown.
 */
export function resultsSeo({ search, category, slug, list, more }: ResultsSeoInput) {
  const city = cityShort(search.city);
  const what = search.kind === 'moto' ? 'motos' : 'voitures';
  const title = `Location de ${what} à ${city}${category !== 'Toutes' ? ` · ${category}` : ''}`;
  const count = list ? resultsCountLabel(list.length, more) : null;
  const description = `${count ? `${count} disponibles` : 'Véhicules disponibles'} à ${city} : prix total affiché avant de réserver, agences de location vérifiées, paiement sécurisé.`;
  const query = new URLSearchParams({ city: search.city, ...(search.kind === 'moto' ? { type: 'moto' } : {}) });
  const path = slug ? `${paths.results}/${encodeURIComponent(slug)}` : `${paths.results}?${query}`;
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
