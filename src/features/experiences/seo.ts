/*
 * Head tags of the experiences pages (CONVENTIONS §10): French titles and descriptions, canonical paths,
 * JSON-LD (ItemList on the list; TouristTrip + Product + BreadcrumbList on the detail).
 */
import { paths } from '@/app/paths';
import type { Experience, ExperienceSummary } from '@/services/domain';
import { detailPath } from './selection';

const ORIGIN = 'https://cardnd.com';
const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`);

/** A plain description of at most 155 characters, cut on a word. */
export function metaDescription(text: string, fallback: string): string {
  const flat = text.replace(/\s+/g, ' ').trim() || fallback;
  if (flat.length <= 155) return flat;
  const cut = flat.slice(0, 154);
  return `${cut.slice(0, Math.max(0, cut.lastIndexOf(' ')))}…`;
}

export function listSeo(city: string, category: string | null, items: ExperienceSummary[] | undefined) {
  const where = city || 'Maroc';
  const title = category ? `${category} à ${where} · Expériences` : `Expériences et excursions à ${where}`;
  const description = `Excursions, activités, visites et transferts à ${where} avec des prestataires vérifiés : prix affiché, paiement sécurisé en ligne et bon envoyé par e-mail.`;
  const jsonLd = items?.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: title,
        itemListElement: items.slice(0, 30).map((e, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${ORIGIN}${detailPath(e)}`,
          name: e.title,
        })),
      }
    : undefined;
  return { title, description, jsonLd };
}

export function detailSeo(e: Experience) {
  const path = detailPath(e);
  const url = `${ORIGIN}${path}`;
  const description = metaDescription(e.description, `${e.title}, ${e.place}.`);
  const images = [e.image, ...e.gallery].filter(Boolean).map(absolute);
  const offer = {
    '@type': 'Offer',
    price: e.fromPrice,
    priceCurrency: 'MAD',
    availability: 'https://schema.org/InStock',
    url,
  };
  const rating = e.rating
    ? { '@type': 'AggregateRating', ratingValue: e.rating.average, reviewCount: e.rating.count, bestRating: 5 }
    : undefined;
  const trip = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: e.title,
    description,
    url,
    image: images,
    touristType: e.category || undefined,
    provider: { '@type': 'Organization', name: 'Cardnd', url: ORIGIN },
    offers: offer,
  };
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: e.title,
    description,
    image: images,
    category: e.category || undefined,
    brand: { '@type': 'Brand', name: 'Cardnd' },
    offers: offer,
    ...(rating ? { aggregateRating: rating } : {}),
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Expériences', item: `${ORIGIN}${paths.experiences}` },
      { '@type': 'ListItem', position: 3, name: e.title, item: url },
    ],
  };
  return {
    title: e.city ? `${e.title} · ${e.city}` : e.title,
    description,
    path,
    image: images[0],
    jsonLd: [trip, product, crumbs],
  };
}
