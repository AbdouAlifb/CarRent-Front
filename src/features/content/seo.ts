/**
 * schema.org data of the pages the platform package owns (P10): home (Organization, WebSite +
 * SearchAction), blog post (Article), agency (AutoRental), breadcrumbs. Canonical URLs are on the
 * production site, like `<Seo>`.
 */
import { paths } from '@/app/paths';
import type { Agency, BlogPost } from '@/services/domain';

export const SITE = 'https://cardnd.com';
const abs = (src: string) => (/^https?:\/\//.test(src) ? src : `${SITE}${src.startsWith('/') ? '' : '/'}${src}`);

/** Support contacts of Decision 27 (owner to confirm). */
const PHONE = '+212708282195';
const EMAIL = 'contact@cardnd.com';

export const HOME_TITLE = 'Cardnd · Location de voitures, motos et expériences au Maroc';
export const HOME_DESCRIPTION =
  'Louez une voiture, une moto ou réservez une expérience auprès d’agences vérifiées au Maroc. Prix total affiché, paiement sécurisé.';

export function homeJsonLd(): object[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Cardnd',
      url: `${SITE}/`,
      logo: `${SITE}/favicon.png`,
      email: EMAIL,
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
      inLanguage: 'fr-MA',
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE}${paths.results}?city={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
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
      inLanguage: 'fr-MA',
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      author: { '@type': 'Organization', name: 'Cardnd', url: `${SITE}/` },
      publisher: { '@type': 'Organization', name: 'Cardnd', logo: { '@type': 'ImageObject', url: `${SITE}/favicon.png` } },
    },
    breadcrumbJsonLd([
      { name: 'Accueil', path: '/' },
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
      { name: 'Accueil', path: '/' },
      { name: agency.name, path },
    ]),
  ];
}
