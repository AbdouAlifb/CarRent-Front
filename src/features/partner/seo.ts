/*
 * Head tags and structured data of the agency pages: «Devenir partenaire» (`/join-us`, Decision 125) and «Logiciel de
 * gestion pour agence de location» (`/logiciel-location-voiture`, Decision 126). Pure: the pages call these at render
 * with their `t`, and `src/prerender/heads.ts` calls them in Node, so the raw HTML and the rendered page carry the
 * same title, description, canonical and JSON-LD (FAQPage built from the questions the page shows, prices from the
 * plans the page shows). No rating, no review, no count: there are none to show.
 */
import { paths } from '@/app/paths';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/app/shell/promos/promoRules';
import { getT, type Translate } from '@/i18n';
import { FAQ, OPTION_MONTHLY, PLANS, SOFTWARE_FAQ } from './content';
import { messages } from './i18n';

const ORIGIN = 'https://cardnd.com';
type T = Translate<typeof messages.catalogues.fr>;

export interface FaqItem {
  q: string;
  a: string;
}

export interface AgencyPageHead {
  title: string;
  description: string;
  path: string;
  jsonLd: object[];
}

/** The questions of «Devenir partenaire», as shown. */
export const partnerFaq = (t: T): FaqItem[] =>
  FAQ.map((id) => ({
    q: t(`faq.${id}.q`),
    a:
      id === 'price'
        ? t('faq.price.a', { essentiel: monthly('essentiel'), complete: monthly('complete'), option: OPTION_MONTHLY })
        : t(`faq.${id}.a`),
  }));

/** Monthly price of a plan (MAD TTC), from `PLANS`. */
function monthly(id: (typeof PLANS)[number]['id']): number {
  const plan = PLANS.find((p) => p.id === id);
  if (!plan) throw new Error(`plan ${id}`);
  return plan.monthly;
}

/** The questions of the software page, as shown. */
export const softwareFaq = (t: T): FaqItem[] =>
  SOFTWARE_FAQ.map((id) => ({ q: t(`soft.faq.${id}.q`), a: t(`soft.faq.${id}.a`) }));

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

function crumbs(t: T, name: string, path: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: t('soft.crumbHome'), path: '/' },
      { name, path },
    ].map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${ORIGIN}${it.path}` })),
  };
}

const monthlyOffer = (name: string, price: number) => ({
  '@type': 'Offer',
  name,
  price: price.toFixed(2),
  priceCurrency: 'MAD',
  priceSpecification: {
    '@type': 'UnitPriceSpecification',
    price: price.toFixed(2),
    priceCurrency: 'MAD',
    unitCode: 'MON',
    valueAddedTaxIncluded: true,
  },
  eligibleRegion: { '@type': 'Country', name: 'MA' },
});

/** The agency app as a `SoftwareApplication`, with the plans the page shows as offers. */
function softwareApplication(t: T): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: t('soft.appName'),
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'iOS, Android',
    description: t('soft.seoDescription'),
    url: `${ORIGIN}${paths.agencySoftware}`,
    downloadUrl: [APP_STORE_URL, PLAY_STORE_URL],
    inLanguage: 'fr',
    publisher: { '@type': 'Organization', name: 'Cardnd', url: `${ORIGIN}/` },
    offers: [
      ...PLANS.map((p) => monthlyOffer(t(`soft.plan.${p.id}.name`), p.monthly)),
      ...PLANS.map((p) =>
        monthlyOffer(t('soft.plan.withOption', { plan: t(`soft.plan.${p.id}.name`) }), p.monthly + OPTION_MONTHLY),
      ),
    ],
  };
}

export function partnerSeo(t: T = getT(messages, 'fr')): AgencyPageHead {
  return {
    title: t('seoTitle'),
    description: t('seoDescription'),
    path: paths.partner,
    jsonLd: [faqPage(partnerFaq(t))],
  };
}

export function softwareSeo(t: T = getT(messages, 'fr')): AgencyPageHead {
  return {
    title: t('soft.seoTitle'),
    description: t('soft.seoDescription'),
    path: paths.agencySoftware,
    jsonLd: [softwareApplication(t), crumbs(t, t('soft.crumb'), paths.agencySoftware), faqPage(softwareFaq(t))],
  };
}
