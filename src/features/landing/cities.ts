/*
 * The landing pages (Decisions 110, 112, 114): the only list of them. The routes, the pages, the head tags, the
 * prerender (`scripts/prerender.mjs`), the sitemap (`scripts/generate-sitemap.mjs`, which reads the static heads),
 * the home destination tiles, the results canonical and the vehicle breadcrumb all read it.
 *
 * - the national hub `/location-voiture-maroc`;
 * - one car page per city with live inventory (`CAR_CITIES`), `/location-voiture/<slug>`;
 * - the airport page of each main city, `/location-voiture/<slug>/<airportPage>`;
 * - city × category pages for the main cities, `/location-voiture/<slug>/<category>` (only where the category has
 *   cars: `categories`);
 * - the experiences page of the cities that have experiences, `/activites/<slug>`.
 *
 * Every page also exists in English under `/en/…` with English slugs (Decision 112). Adding a city here adds its
 * pages; its texts go in the catalogues (`city.<slug>.*`, `airport.<slug>.*`, `cat.<slug>.*`), which `tsc` then
 * requires in both languages. Only add a city or a category with real inventory (no empty pages).
 */
import { paths } from '@/app/paths';
import type { Locale } from '@/i18n';
import type { VehicleSummary } from '@/services/domain';

export type CitySlug =
  | 'marrakech'
  | 'casablanca'
  | 'rabat'
  | 'tanger'
  | 'fes'
  | 'agadir'
  | 'kenitra'
  | 'nador'
  | 'meknes'
  | 'essaouira'
  | 'tetouan'
  | 'oujda'
  | 'dakhla';

/** The cities with an airport page and category pages. */
export type MainCitySlug = 'marrakech' | 'casablanca' | 'rabat' | 'tanger' | 'fes' | 'agadir';

export type CategoryKey = 'automatique' | 'suv4x4' | 'economique' | 'luxe';

export interface LandingCity {
  /** URL slug: `/location-voiture/<slug>`, `/activites/<slug>`. */
  slug: CitySlug;
  /** English URL slug: `/en/car-rental/<en>`, `/en/experiences/<en>`. */
  en: string;
  /** The city as the backend stores it (search `city`, agency city). */
  city: string;
  /** IATA code of the city's airport, or of the nearest one (Kénitra: Rabat-Salé, Meknès: Fès-Saïss). */
  airport: string;
  /** The city whose airport page covers this city's airport (itself for the main cities). */
  airportCity?: MainCitySlug;
}

export interface MainCity extends LandingCity {
  slug: MainCitySlug;
  /** French slug of the airport page (`/location-voiture/<slug>/<airportPage>`); English: `airport`. */
  airportPage: string;
  /** The category pages of the city: only categories with cars there (live inventory, 2026-11-07). */
  categories: readonly CategoryKey[];
}

export interface LandingCategory {
  key: CategoryKey;
  /** French URL slug. */
  slug: string;
  /** English URL slug. */
  en: string;
  /** Results link of the category: path slug (`/listings/listing-grid/<slug>`) and/or transmission filter. */
  results: { slug?: string; transmission?: 'auto' };
}

const ALL_CATEGORIES: readonly CategoryKey[] = ['automatique', 'suv4x4', 'economique', 'luxe'];

const MAIN_CITIES: readonly MainCity[] = [
  // i18n-ignore-start: backend city values (CarRent-dash AgencyForm: «Tangier», «Fes») and URL slugs
  {
    slug: 'marrakech',
    en: 'marrakech',
    city: 'Marrakech',
    airport: 'RAK',
    airportPage: 'aeroport-menara',
    categories: ALL_CATEGORIES,
  },
  {
    slug: 'casablanca',
    en: 'casablanca',
    city: 'Casablanca',
    airport: 'CMN',
    airportPage: 'aeroport-mohammed-v',
    categories: ALL_CATEGORIES,
  },
  {
    slug: 'rabat',
    en: 'rabat',
    city: 'Rabat',
    airport: 'RBA',
    airportPage: 'aeroport-rabat-sale',
    categories: ALL_CATEGORIES,
  },
  {
    slug: 'tanger',
    en: 'tangier',
    city: 'Tangier',
    airport: 'TNG',
    airportPage: 'aeroport-ibn-battouta',
    categories: ALL_CATEGORIES,
  },
  {
    slug: 'fes',
    en: 'fez',
    city: 'Fes',
    airport: 'FEZ',
    airportPage: 'aeroport-fes-saiss',
    categories: ALL_CATEGORIES,
  },
  {
    slug: 'agadir',
    en: 'agadir',
    city: 'Agadir',
    airport: 'AGA',
    airportPage: 'aeroport-al-massira',
    categories: ALL_CATEGORIES,
  },
  // i18n-ignore-end
];

/** Car rental pages, most searched first: the main cities, then the other cities with inventory (≥ 7 cars, ≥ 2 agencies). */
export const CAR_CITIES: readonly LandingCity[] = [
  ...MAIN_CITIES,
  // i18n-ignore-start: backend city values and URL slugs
  { slug: 'kenitra', en: 'kenitra', city: 'Kenitra', airport: 'RBA', airportCity: 'rabat' },
  { slug: 'nador', en: 'nador', city: 'Nador', airport: 'NDR' },
  { slug: 'meknes', en: 'meknes', city: 'Meknes', airport: 'FEZ', airportCity: 'fes' },
  { slug: 'essaouira', en: 'essaouira', city: 'Essaouira', airport: 'ESU' },
  { slug: 'tetouan', en: 'tetouan', city: 'Tetouan', airport: 'TTU' },
  { slug: 'oujda', en: 'oujda', city: 'Oujda', airport: 'OUD' },
  { slug: 'dakhla', en: 'dakhla', city: 'Dakhla', airport: 'VIL' },
  // i18n-ignore-end
];

/** Category pages, in the order of the links. */
export const LANDING_CATEGORIES: readonly LandingCategory[] = [
  // i18n-ignore-start: URL slugs and results filters
  { key: 'automatique', slug: 'automatique', en: 'automatic', results: { transmission: 'auto' } },
  { key: 'suv4x4', slug: 'suv-4x4', en: 'suv-4x4', results: { slug: 'suv-4x4' } },
  { key: 'economique', slug: 'economique', en: 'economy', results: { slug: 'economy' } },
  { key: 'luxe', slug: 'luxe', en: 'luxury', results: { slug: 'luxury' } },
  // i18n-ignore-end
];

/** Experience pages: only cities whose catalogue has experiences (Marrakech today). */
export const EXPERIENCE_CITIES: readonly LandingCity[] = CAR_CITIES.filter((c) => c.slug === 'marrakech');

export const isMainCity = (c: LandingCity): c is MainCity => 'airportPage' in c;
export const mainCity = (slug: MainCitySlug): MainCity => MAIN_CITIES.find((c) => c.slug === slug) as MainCity;
export const landingCategory = (key: CategoryKey): LandingCategory =>
  LANDING_CATEGORIES.find((c) => c.key === key) as LandingCategory;
/** The categories with a page in a city (none for the cities without category pages). */
export const cityCategories = (c: LandingCity): LandingCategory[] =>
  isMainCity(c) ? c.categories.map(landingCategory) : [];
/** The airport page that serves a city: its own, or the nearest main city's. */
export const airportCityOf = (c: LandingCity): MainCity | undefined =>
  isMainCity(c) ? c : c.airportCity && mainCity(c.airportCity);

/* ── Vehicles of a category ── */

/** «SUV / 4×4» → «suv-4x4», «Economy » → «economy» (accents dropped, × spelled x). */
const nameKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/×/g, 'x')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * The server category names (as `nameKey`) of each category page: the live backend names («Economy», «SUV / 4×4»,
 * «Luxury», «Luxury SUV») and the demo data's French ones. A luxury SUV is in both «SUV» and «Luxe».
 */
const CATEGORY_NAMES: Record<Exclude<CategoryKey, 'automatique'>, readonly string[]> = {
  // i18n-ignore-start: server category names, matched (never shown)
  suv4x4: ['suv-4x4', 'suv-44', 'suv', 'suv-4x4-', 'luxury-suv', 'suv-luxe', 'suv-de-luxe'],
  economique: ['economy', 'economique', 'economie', 'eco'],
  luxe: ['luxury', 'luxe', 'premium', 'luxury-suv', 'suv-luxe', 'suv-de-luxe'],
  // i18n-ignore-end
};

/** Is this vehicle in the category page? Automatic: by gearbox («Automatique» / «Automatic»); others: by category. */
export function inCategory(key: CategoryKey, v: Pick<VehicleSummary, 'category' | 'transmission'>): boolean {
  if (key === 'automatique') return /^auto/i.test(v.transmission.trim());
  return CATEGORY_NAMES[key].includes(nameKey(v.category));
}

/**
 * Fewest cars a city × category page needs to be indexed and linked from its city's pages (doorway risk, review
 * 2026-11-07): below it the page is mostly the same text as its siblings with a short list. It still exists (old
 * links, search results) but is `noindex`, out of the sitemap and out of its city's category links.
 */
export const MIN_CATEGORY_CARS = 8;

/**
 * The categories of a city with fewer than `MIN_CATEGORY_CARS` cars in `cars` (the city's cars online, no dates).
 * Empty while the list is unknown (loading, error, or no build-time data): every page stays as it is.
 */
export function thinCategories(c: LandingCity, cars: readonly VehicleSummary[] | undefined): Set<CategoryKey> {
  if (!cars) return new Set();
  return new Set(
    cityCategories(c)
      .filter((cat) => cars.filter((v) => inCategory(cat.key, v)).length < MIN_CATEGORY_CARS)
      .map((cat) => cat.key),
  );
}

/* ── Pages ── */

export type LandingPage =
  | { kind: 'hub' }
  | { kind: 'city'; city: LandingCity }
  | { kind: 'airport'; city: MainCity }
  | { kind: 'category'; city: MainCity; category: LandingCategory };

/** Every car landing page: hub, cities, airports, city × category (French and English URLs: `landingPath`). */
export const LANDING_PAGES: readonly LandingPage[] = [
  { kind: 'hub' },
  ...CAR_CITIES.map((city) => ({ kind: 'city' as const, city })),
  ...MAIN_CITIES.map((city) => ({ kind: 'airport' as const, city })),
  ...MAIN_CITIES.flatMap((city) =>
    city.categories.map((key) => ({ kind: 'category' as const, city, category: landingCategory(key) })),
  ),
];

/** English sub-page slug of an airport page. */
export const AIRPORT_EN = 'airport'; // i18n-ignore: URL slug

/** The city of a page URL slug, in that page's language (`tanger` in French, `tangier` in English). */
export const carCity = (slug: string | undefined, lang: Locale = 'fr') =>
  CAR_CITIES.find((c) => (lang === 'en' ? c.en : c.slug) === slug);
export const experienceCity = (slug: string | undefined, lang: Locale = 'fr') =>
  EXPERIENCE_CITIES.find((c) => (lang === 'en' ? c.en : c.slug) === slug);

/** URL of a city's car page in a language. */
export const carCityPath = (c: LandingCity, lang: Locale) =>
  lang === 'en' ? paths.carCityEn(c.en) : paths.carCity(c.slug);
/** URL of a city's experiences page in a language. */
export const experienceCityPath = (c: LandingCity, lang: Locale) =>
  lang === 'en' ? paths.experienceCityEn(c.en) : paths.experienceCity(c.slug);
/**
 * Canonical URL of the experiences list `/activities` (Decision 131): while one city has experiences, its page
 * `/activites/<slug>` is the one indexed URL for «activités <ville>» (the two pages showed the same catalogue and
 * competed for the same searches). `/activities` stays reachable (menus, old links), pointing its canonical there.
 */
export const experiencesHubPath = (): string => {
  const [only, ...others] = EXPERIENCE_CITIES;
  return only && !others.length ? experienceCityPath(only, 'fr') : paths.experiences;
};
/** URL of a main city's airport page. */
export const airportPath = (c: MainCity, lang: Locale) =>
  lang === 'en' ? paths.carCityPageEn(c.en, AIRPORT_EN) : paths.carCityPage(c.slug, c.airportPage);
/** URL of a city × category page. */
export const categoryPath = (c: MainCity, cat: LandingCategory, lang: Locale) =>
  lang === 'en' ? paths.carCityPageEn(c.en, cat.en) : paths.carCityPage(c.slug, cat.slug);
/** URL of the national hub. */
export const hubPath = (lang: Locale) => (lang === 'en' ? paths.carHubEn : paths.carHub);

/** URL of a landing page in a language. */
export function landingPath(p: LandingPage, lang: Locale): string {
  switch (p.kind) {
    case 'hub':
      return hubPath(lang);
    case 'city':
      return carCityPath(p.city, lang);
    case 'airport':
      return airportPath(p.city, lang);
    case 'category':
      return categoryPath(p.city, p.category, lang);
  }
}

/** Both language versions of a landing page (`hreflang`), French first. */
export interface Alternates {
  fr: string;
  en: string;
}

export const landingAlternates = (p: LandingPage): Alternates => ({
  fr: landingPath(p, 'fr'),
  en: landingPath(p, 'en'),
});

/** The airport or category page under a city (`/location-voiture/<city>/<sub>`), in the URL's language. */
export function carSubPage(citySlug: string | undefined, sub: string | undefined, lang: Locale = 'fr') {
  const c = carCity(citySlug, lang);
  if (!c || !isMainCity(c) || !sub) return undefined;
  if (sub === (lang === 'en' ? AIRPORT_EN : c.airportPage)) return { kind: 'airport' as const, city: c };
  const category = cityCategories(c).find((x) => (lang === 'en' ? x.en : x.slug) === sub);
  return category ? { kind: 'category' as const, city: c, category } : undefined;
}

/** The French version of an English landing URL (`/en/car-rental/tangier` → `/location-voiture/tanger`), if any. */
export function frenchPathOf(pathname: string): string | undefined {
  const [, en, kind, slug] = pathname.split('/');
  if (en !== 'en') return undefined;
  if (kind === 'car-rental') {
    const page = LANDING_PAGES.find((p) => landingPath(p, 'en') === pathname);
    return page && landingPath(page, 'fr');
  }
  if (kind === 'experiences') {
    const c = experienceCity(slug, 'en');
    return c && paths.experienceCity(c.slug);
  }
  return undefined;
}

const cityKey = (city: string) => city.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Other spellings of a backend city («Tanger», «Fès», «Fez», «Tétouan»). */
const ALIASES: Record<string, CitySlug> = { tanger: 'tanger', tangier: 'tanger', fes: 'fes', fez: 'fes' };

/**
 * The car landing page of a search city («Marrakech», «Tangier», «Fès», «Casablanca - Aéroport Mohammed V»…), if it
 * has one. The pickup point after « – » or the API's « - » is dropped.
 */
export function carCityOf(city: string): LandingCity | undefined {
  const key = cityKey(city.split(/\s[–-]\s/)[0] ?? city);
  const slug = ALIASES[key] ?? key;
  return carCity(slug);
}

/* ── Legacy category URLs ── */

/**
 * The category page of an old category slug (`/listings/listing-grid/<slug>`, the old sitemap's English slugs and
 * the results' French ones), if there is one.
 */
const LEGACY_CATEGORY: Record<string, CategoryKey> = {
  // i18n-ignore-start: URL slugs
  economy: 'economique',
  economique: 'economique',
  luxury: 'luxe',
  luxe: 'luxe',
  'suv-44': 'suv4x4',
  'suv-4x4': 'suv4x4',
  // i18n-ignore-end
};
export const legacyCategoryKey = (slug: string): CategoryKey | undefined =>
  LEGACY_CATEGORY[decodeURIComponent(slug).trim().toLowerCase()];
