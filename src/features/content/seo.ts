/**
 * schema.org data of the pages the platform package owns (P10): home (Organization, WebSite, MobileApplication), blog post (Article), agency (AutoRental), breadcrumbs. Canonical URLs are on the
 * production site, like `<Seo>`.
 */
import { paths } from '@/app/paths';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/app/shell/promos/promoRules';
import { getLocale, getT, ns } from '@/i18n';
import type { Agency, BlogPost } from '@/services/domain';
import { messages } from './i18n';

export const SITE = 'https://cardnd.com';
const abs = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE}${src.startsWith('/') ? '' : '/'}${src}`);

/** Support contacts of Decision 27 (owner to confirm). */
const PHONE = '+212708282195';
const EMAIL = 'contact@cardnd.com';
/** The app icon at 512 px (Google wants a logo of at least 112 px, Decision 108). */
export const LOGO = `${SITE}/logo-512.png`;
/** Cardnd's own profiles (the legacy footer and app banner links). */
export const SAME_AS = [
  'https://www.instagram.com/cardnd_ma/',
  'https://www.linkedin.com/company/cardnd',
  'https://x.com/CARDND_MA',
  'https://apps.apple.com/ma/app/cardnd/id6754260216',
  'https://play.google.com/store/apps/details?id=com.openlluna.cardnd',
];

/** `inLanguage` of the schema.org data: the page's language (crawlers get French, Decision 95). */
const inLanguage = () => (getLocale() === 'en' ? 'en' : 'fr-MA');
const t = (key: 'seo.home.title' | 'seo.home.description' | 'breadcrumb.home') => getT(messages)(key);

/** Home page title and description, in the current language. */
export const homeTitle = () => t('seo.home.title');
export const homeDescription = () => t('seo.home.description');

export function homeJsonLd(): object[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Cardnd',
      url: `${SITE}/`,
      logo: LOGO,
      email: EMAIL,
      sameAs: SAME_AS,
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: PHONE,
        email: EMAIL,
        contactType: 'customer service',
        areaServed: 'MA',
        availableLanguage: ['French', 'English'],
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Cardnd',
      url: `${SITE}/`,
      inLanguage: inLanguage(),
    },
    mobileApplicationJsonLd(),
  ];
}

/**
 * The client app the home page's download card links to. Free, both stores, no `aggregateRating` (the card shows
 * no rating; a rating must come from real store reviews, never be invented). The agency software page describes
 * the same binary for agencies (`SoftwareApplication`, its own name and plans), on its own URL.
 */
export function mobileApplicationJsonLd(): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    name: 'Cardnd',
    operatingSystem: 'iOS, Android',
    applicationCategory: 'TravelApplication',
    description: getT(ns.components)('appCard.text'),
    url: `${SITE}/`,
    downloadUrl: [APP_STORE_URL, PLAY_STORE_URL],
    installUrl: [APP_STORE_URL, PLAY_STORE_URL],
    inLanguage: inLanguage(),
    image: LOGO,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'MAD' },
    publisher: { '@type': 'Organization', name: 'Cardnd', url: `${SITE}/` },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${SITE}${it.path}`,
    })),
  };
}

export function articleJsonLd(post: BlogPost): object[] {
  const url = `${SITE}${paths.blogPost(post.id)}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title.slice(0, 110),
      description: post.excerpt,
      ...(post.image ? { image: [abs(post.image)] } : {}),
      datePublished: post.date,
      articleSection: post.category,
      inLanguage: inLanguage(),
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      author: { '@type': 'Organization', name: 'Cardnd', url: `${SITE}/` },
      publisher: { '@type': 'Organization', name: 'Cardnd', logo: { '@type': 'ImageObject', url: LOGO } },
    },
    breadcrumbJsonLd([
      { name: t('breadcrumb.home'), path: '/' },
      { name: 'Blog', path: paths.blog },
      { name: post.title, path: paths.blogPost(post.id) },
    ]),
  ];
}

/** `AutoRental` (a LocalBusiness) for the public agency page. */
export function agencyJsonLd(agency: Agency, path: string): object[] {
  const business: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'AutoRental',
    name: agency.name,
    url: `${SITE}${path}`,
    description: agency.description,
    address: {
      '@type': 'PostalAddress',
      streetAddress: agency.address || undefined,
      addressLocality: agency.city,
      addressCountry: 'MA',
    },
    areaServed: agency.city,
  };
  if (agency.rating && agency.rating.count > 0) {
    business.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(agency.rating.average.toFixed(1)),
      reviewCount: agency.rating.count,
    };
  }
  return [
    business,
    breadcrumbJsonLd([
      { name: t('breadcrumb.home'), path: '/' },
      { name: agency.name, path },
    ]),
  ];
}
