/*
 * Head tags of the city landing pages (Decision 110). Pure: the pages call these at render with their `t`, and
 * `scripts/prerender.mjs` calls them in Node (French) to write the static head of each page, so the raw HTML and
 * the rendered page carry the same title, description and canonical. `lang` is the language of the page's URL
 * (Decision 112): the canonical is that URL, and `alternates` lists both versions for `hreflang`.
 */
import { paths } from '@/app/paths';
import { getT, type Locale, type Translate } from '@/i18n';
import { carCityPath, experienceCityPath, type Alternates, type LandingCity } from './cities';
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

/** The display name of a landing city in the language of `t` («Tanger», "Tangier"). */
export const cityName = (c: LandingCity, t: T) => t(`city.${c.slug}.name`);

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

export function carCitySeo(c: LandingCity, t: T = getT(messages), lang: Locale = 'fr'): PageHead {
  const city = cityName(c, t);
  const path = carCityPath(c, lang);
  return {
    title: t('seo.car.title', { city }),
    description: t('seo.car.description', { city }),
    path,
    alternates: { fr: carCityPath(c, 'fr'), en: carCityPath(c, 'en') },
    jsonLd: [crumbs(t, [{ name: t('car.others.link', { city }), path }])],
  };
}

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
    ],
  };
}
