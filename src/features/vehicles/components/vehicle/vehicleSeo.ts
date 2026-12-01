/**
 * schema.org data of the vehicle page (P10 for this page): a Product with its daily Offer in MAD, and the
 * breadcrumb Accueil › Location à <ville> › <modèle>. Canonical URLs are on the production site.
 */
import { paths } from '@/app/paths';
import { getT, type Translate } from '@/i18n';
import type { Vehicle } from '@/services/domain';
import { carCityOf } from '@/features/landing/cities';
import { messages } from '../../i18n';

const SITE = 'https://cardnd.com';

export function vehicleJsonLd(
  v: Vehicle,
  city: string,
  absolute: (src: string) => string,
  t: Translate<typeof messages.catalogues.fr> = getT(messages),
): object[] {
  // The model's page in this city (its other units point there): the same URL as the canonical.
  const url = `${SITE}${paths.vehicle(v.canonicalId)}`;
  const images = [v.image, ...v.gallery].filter(Boolean).map(absolute);
  const price = String(Math.round(v.pricePerDay));
  const product: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: v.year ? `${v.name} ${v.year}` : v.name,
    image: images,
    description: t('jsonLd.description', {
      name: v.name,
      city,
      count: v.seats,
      transmission: v.transmission.toLowerCase(),
      fuel: v.fuel.toLowerCase(),
    }),
    ...(v.category ? { category: v.category } : {}),
    brand: { '@type': 'Brand', name: v.name.split(' ')[0] },
    offers: {
      '@type': 'Offer',
      url,
      price,
      priceCurrency: 'MAD',
      availability: 'https://schema.org/InStock',
      priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'MAD', unitCode: 'DAY' },
    },
  };
  if (v.rating && v.rating.count > 0) {
    product.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(v.rating.average.toFixed(1)),
      reviewCount: v.rating.count,
    };
  }
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t('jsonLd.home'), item: `${SITE}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: t('jsonLd.results', { city }),
        item: (() => {
          const landing = carCityOf(city);
          return landing
            ? `${SITE}${paths.carCity(landing.slug)}`
            : `${SITE}${paths.results}?city=${encodeURIComponent(city)}`;
        })(),
      },
      { '@type': 'ListItem', position: 3, name: v.name, item: url },
    ],
  };
  return [product, breadcrumb];
}
