/*
 * The city landing pages (Decision 110): the only list of them. The routes, the page, the head tags, the prerender
 * (`scripts/prerender.mjs`), the sitemap (`scripts/generate-sitemap.mjs`, held equal by `sitemap.test.ts`), the home
 * destination tiles and the results canonical all read it. Adding a city here adds a page; its texts go in the
 * catalogues (`city.<slug>.*`), which `tsc` then requires in both languages.
 */
export interface LandingCity {
  /** URL slug: `/location-voiture/<slug>`, `/activites/<slug>`. */
  slug: CitySlug;
  /** The city as the backend stores it (search `city`, agency city). */
  city: string;
  /** IATA code of the city's airport. */
  airport: string;
}

export type CitySlug = 'marrakech' | 'casablanca' | 'rabat' | 'tanger' | 'fes' | 'agadir';

/** Car rental pages, most searched first. */
export const CAR_CITIES: readonly LandingCity[] = [
  // i18n-ignore-start: backend city values (CarRent-dash AgencyForm: «Tangier», «Fes»)
  { slug: 'marrakech', city: 'Marrakech', airport: 'RAK' },
  { slug: 'casablanca', city: 'Casablanca', airport: 'CMN' },
  { slug: 'rabat', city: 'Rabat', airport: 'RBA' },
  { slug: 'tanger', city: 'Tangier', airport: 'TNG' },
  { slug: 'fes', city: 'Fes', airport: 'FEZ' },
  { slug: 'agadir', city: 'Agadir', airport: 'AGA' },
  // i18n-ignore-end
];

/** Experience pages: only cities whose catalogue has experiences (Marrakech today). */
export const EXPERIENCE_CITIES: readonly LandingCity[] = CAR_CITIES.filter((c) => c.slug === 'marrakech');

export const carCity = (slug: string | undefined) => CAR_CITIES.find((c) => c.slug === slug);
export const experienceCity = (slug: string | undefined) => EXPERIENCE_CITIES.find((c) => c.slug === slug);

const cityKey = (city: string) => city.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Other spellings of a backend city («Tanger», «Fès», «Fez»). */
const ALIASES: Record<string, CitySlug> = { tanger: 'tanger', tangier: 'tanger', fes: 'fes', fez: 'fes' };

/** The car landing page of a search city («Marrakech», «Tangier», «Fès»…), if it has one. */
export function carCityOf(city: string): LandingCity | undefined {
  const key = cityKey(city.split(' – ')[0] ?? city);
  const slug = ALIASES[key] ?? key;
  return carCity(slug);
}
