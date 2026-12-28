/*
 * Head tags of the experiences pages (CONVENTIONS §10): titles and descriptions in the current language
 * (crawlers get French, Decision 95), canonical paths, JSON-LD (ItemList on the list; TouristTrip + Product +
 * BreadcrumbList on the detail). Called at render by pages that re-render on a language change.
 */
import { experiencesHubPath } from '@/features/landing/cities';
import { liveT, ns } from '@/i18n';
import type { Experience, ExperienceSummary } from '@/services/domain';
import { messages } from './i18n';
import { detailPath } from './selection';

const tx = liveT(messages);
const tc = liveT(ns.common);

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
  const where = city || tx('seo.morocco');
  const title = category ? tx('seo.list.titleCategory', { category, where }) : tx('seo.list.title', { where });
  const description = tx('seo.list.description', { where });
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

/** Accents and case aside («Fès» = «fes»). */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** «{titre} · {ville}», unless the title already names the city («Marrakech : Agafay…» stays as it is). */
export function detailTitle(title: string, city: string | null | undefined): string {
  if (!city || fold(title).includes(fold(city))) return title;
  return `${title} · ${city}`;
}

export function detailSeo(e: Experience) {
  const path = detailPath(e);
  const url = `${ORIGIN}${path}`;
  // The short description first: written as a summary, it names no supplier (the long one often does).
  const description = metaDescription(e.summary || e.description, `${e.title}, ${e.place}.`);
  const images = [e.image, ...e.gallery].filter(Boolean).map(absolute);
  // No offer when the server prices nothing (never a 0 MAD offer).
  const offer =
    e.fromPrice === null
      ? undefined
      : { '@type': 'Offer', price: e.fromPrice, priceCurrency: 'MAD', availability: 'https://schema.org/InStock', url };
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
  // Google rejects a Product with neither offers nor a rating (Search Console «invalid item»): none is sent then.
  const product = (offer || rating) && {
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
      { '@type': 'ListItem', position: 1, name: tx('seo.crumb.home'), item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: tc('experiences'), item: `${ORIGIN}${experiencesHubPath()}` },
      { '@type': 'ListItem', position: 3, name: e.title, item: url },
    ],
  };
  return {
    title: detailTitle(e.title, e.city),
    description,
    path,
    image: images[0],
    jsonLd: product ? [trip, product, crumbs] : [trip, crumbs],
  };
}
