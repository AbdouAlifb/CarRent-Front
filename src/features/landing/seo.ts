/*
 * Head tags and structured data of the landing pages (Decisions 110, 112, 114). Pure: the pages call these at render
 * with their `t`, and `src/prerender/heads.ts` calls them in Node to write the static head of each page, so the raw
 * HTML and the rendered page carry the same title, description, canonical and static JSON-LD (BreadcrumbList and
 * FAQPage, built from the questions the page shows). `lang` is the language of the page's URL (Decision 112): the
 * canonical is that URL, and `alternates` lists both versions for `hreflang`.
 *
 * The live JSON-LD (ItemList of the cars shown, AggregateOffer of the visible «N voitures · dès X») is rendered by the
 * page in its body (`liveJsonLd`, `<JsonLd>`) from the data it shows: the build-time data in the prerendered HTML
 * (Decision 115), then the live data in the browser; never in the static head.
 */
import { paths } from '@/app/paths';
import { getT, type Locale, type Translate } from '@/i18n';
import type { VehicleSummary } from '@/services/domain';
import {
  airportPath,
  carCityPath,
  categoryPath,
  experienceCityPath,
  hubPath,
  landingAlternates,
  type Alternates,
  type LandingCategory,
  type LandingCity,
  type LandingPage,
  type MainCity,
} from './cities';
import { messages } from './i18n';

const ORIGIN = 'https://cardnd.com';
type T = Translate<typeof messages.catalogues.fr>;

export interface PageHead {
  title: string;
  description: string;
  path: string;
  alternates: Alternates;
  jsonLd: object[];
}

export interface FaqItem {
  q: string;
  a: string;
}

/** The display name of a landing city in the language of `t` («Tanger», "Tangier"). */
export const cityName = (c: LandingCity, t: T) => t(`city.${c.slug}.name`);
/** The airport name of a city («Marrakech-Ménara»). */
export const airportName = (c: LandingCity, t: T) => t(`city.${c.slug}.airport`);

function crumbs(t: T, items: { name: string; path: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: t('crumb.home'), path: '/' }, ...items].map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${ORIGIN}${it.path}`,
    })),
  };
}

/** FAQPage of the questions a page shows (the same list, so the markup matches the visible text). */
function faqPage(items: FaqItem[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  };
}

/* ── Questions of each page (shown, and marked up as FAQPage) ── */

export const hubFaq = (t: T): FaqItem[] => [
  { q: t('hub.faq1.q'), a: t('hub.faq1.a') },
  { q: t('hub.faq2.q'), a: t('hub.faq2.a') },
  { q: t('hub.faq3.q'), a: t('hub.faq3.a') },
  { q: t('hub.faq4.q'), a: t('hub.faq4.a') },
  { q: t('hub.faq5.q'), a: t('hub.faq5.a') },
  { q: t('hub.faq6.q'), a: t('hub.faq6.a') },
  { q: t('car.faq.card.q'), a: t('car.faq.card.a') },
  { q: t('car.faq.cancel.q'), a: t('car.faq.cancel.a') },
];

export function cityFaq(c: LandingCity, t: T): FaqItem[] {
  const city = cityName(c, t);
  const airport = airportName(c, t);
  return [
    { q: t('car.faq.price.q', { city }), a: t('car.faq.price.a') },
    { q: t(`city.${c.slug}.faq1.q`), a: t(`city.${c.slug}.faq1.a`) },
    { q: t('car.faq.airport.q', { airport }), a: t('car.faq.airport.a', { airport, code: c.airport }) },
    { q: t(`city.${c.slug}.faq2.q`), a: t(`city.${c.slug}.faq2.a`) },
    { q: t('car.faq.card.q'), a: t('car.faq.card.a') },
    { q: t(`city.${c.slug}.faq3.q`), a: t(`city.${c.slug}.faq3.a`) },
    { q: t('car.faq.docs.q', { city }), a: t('car.faq.docs.a') },
    { q: t('car.faq.cancel.q'), a: t('car.faq.cancel.a') },
  ];
}

export function airportFaq(c: MainCity, t: T): FaqItem[] {
  const airport = airportName(c, t);
  return [
    { q: t(`airport.${c.slug}.faq1.q`), a: t(`airport.${c.slug}.faq1.a`) },
    { q: t('airport.faq.fee.q', { airport }), a: t('airport.faq.fee.a') },
    { q: t(`airport.${c.slug}.faq2.q`), a: t(`airport.${c.slug}.faq2.a`) },
    { q: t('car.faq.card.q'), a: t('car.faq.card.a') },
    { q: t('car.faq.docs.q', { city: cityName(c, t) }), a: t('car.faq.docs.a') },
  ];
}

export const categoryFaq = (cat: LandingCategory, t: T): FaqItem[] => [
  { q: t(`category.${cat.key}.faq1.q`), a: t(`category.${cat.key}.faq1.a`) },
  { q: t(`category.${cat.key}.faq2.q`), a: t(`category.${cat.key}.faq2.a`) },
  { q: t('car.faq.card.q'), a: t('car.faq.card.a') },
  { q: t('car.faq.cancel.q'), a: t('car.faq.cancel.a') },
];

/* ── Heads ── */

export function hubSeo(t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const path = hubPath(lang);
  return {
    title: t('seo.hub.title'),
    description: t('seo.hub.description'),
    path,
    alternates: landingAlternates({ kind: 'hub' }),
    jsonLd: [crumbs(t, [{ name: t('crumb.hub'), path }]), faqPage(hubFaq(t))],
  };
}

export function carCitySeo(c: LandingCity, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const city = cityName(c, t);
  const path = carCityPath(c, lang);
  return {
    title: t('seo.car.title', { city }),
    description: t('seo.car.description', { city }),
    path,
    alternates: landingAlternates({ kind: 'city', city: c }),
    jsonLd: [
      crumbs(t, [
        { name: t('crumb.hub'), path: hubPath(lang) },
        { name: t('car.others.link', { city }), path },
      ]),
      faqPage(cityFaq(c, t)),
    ],
  };
}

export function airportSeo(c: MainCity, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const city = cityName(c, t);
  const airport = airportName(c, t);
  const path = airportPath(c, lang);
  return {
    title: t('seo.airport.title', { airport, code: c.airport }),
    description: t('seo.airport.description', { airport, city }),
    path,
    alternates: landingAlternates({ kind: 'airport', city: c }),
    jsonLd: [
      crumbs(t, [
        { name: t('crumb.hub'), path: hubPath(lang) },
        { name: t('car.others.link', { city }), path: carCityPath(c, lang) },
        { name: t('airport.name', { airport }), path },
      ]),
      faqPage(airportFaq(c, t)),
    ],
  };
}

export function categorySeo(c: MainCity, cat: LandingCategory, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const city = cityName(c, t);
  const path = categoryPath(c, cat, lang);
  return {
    title: t(`seo.category.${cat.key}.title`, { city }),
    description: t(`seo.category.${cat.key}.description`, { city }),
    path,
    alternates: landingAlternates({ kind: 'category', city: c, category: cat }),
    jsonLd: [
      crumbs(t, [
        { name: t('crumb.hub'), path: hubPath(lang) },
        { name: t('car.others.link', { city }), path: carCityPath(c, lang) },
        { name: t(`category.${cat.key}.link`, { city }), path },
      ]),
      faqPage(categoryFaq(cat, t)),
    ],
  };
}

/** The head of any car landing page. */
export function landingSeo(p: LandingPage, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  switch (p.kind) {
    case 'hub':
      return hubSeo(t, lang);
    case 'city':
      return carCitySeo(p.city, t, lang);
    case 'airport':
      return airportSeo(p.city, t, lang);
    case 'category':
      return categorySeo(p.city, p.category, t, lang);
  }
}

export const experienceFaq = (t: T): FaqItem[] => [
  { q: t('exp.faq.card.q'), a: t('exp.faq.card.a') },
  { q: t('exp.faq.pickup.q'), a: t('exp.faq.pickup.a') },
  { q: t('exp.faq.voucher.q'), a: t('exp.faq.voucher.a') },
  { q: t('exp.faq.cancel.q'), a: t('exp.faq.cancel.a') },
];

export function experienceCitySeo(c: LandingCity, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const city = cityName(c, t);
  const path = experienceCityPath(c, lang);
  return {
    title: t('seo.exp.title', { city }),
    description: t('seo.exp.description', { city }),
    path,
    alternates: { fr: experienceCityPath(c, 'fr'), en: experienceCityPath(c, 'en') },
    jsonLd: [
      crumbs(t, [
        { name: t('exp.eyebrow'), path: paths.experiences },
        { name: city, path },
      ]),
      faqPage(experienceFaq(t)),
    ],
  };
}

/* ── Live structured data (in the page body, from the data the page shows) ── */

interface LiveInput {
  /** The page's subject («Location de voiture à Marrakech»). */
  name: string;
  path: string;
  /** The cards shown on the page. */
  shown: readonly VehicleSummary[];
  /** The visible «N voitures · dès X», when shown in MAD: an AggregateOffer with exactly these numbers. */
  offer?: { count: number; lowPrice: number };
}

/**
 * ItemList of the cars shown and, when the page shows «N voitures · dès X MAD», a Product with that AggregateOffer
 * (lowPrice, offerCount, MAD), so the markup always equals the visible text (Google's rule for offers).
 */
export function liveJsonLd({ name, path, shown, offer }: LiveInput): object[] {
  const out: object[] = [];
  if (shown.length)
    out.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name,
      numberOfItems: shown.length,
      itemListElement: shown.map((v, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: v.name,
        url: `${ORIGIN}${paths.vehicle(v.id)}`,
      })),
    });
  if (offer && offer.count > 0 && offer.lowPrice > 0)
    out.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name,
      url: `${ORIGIN}${path}`,
      offers: {
        '@type': 'AggregateOffer',
        // Whole MAD, as `f.money` shows it («dès 288 MAD» for 287.5).
        lowPrice: Math.round(offer.lowPrice),
        offerCount: offer.count,
        priceCurrency: 'MAD',
      },
    });
  return out;
}
