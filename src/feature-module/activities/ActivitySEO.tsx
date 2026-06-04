import React from 'react';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-helmet has no bundled types; same pattern used in contact.tsx, listing-list.tsx
import { Helmet } from 'react-helmet';
import { Activity } from './types';
import { resolveActivityImg } from './activityImgUtils';

const DOMAIN = 'https://cardnd.com';
const DEFAULT_OG_IMAGE = `${DOMAIN}/assets/cardnd-og.jpg`;

/* ─── Grid page SEO ──────────────────────────────────────────────────────── */

interface GridSEOProps {
  city?: string;
  categoryName?: string;
  activities: Activity[];
}

export const ActivityGridSEO: React.FC<GridSEOProps> = ({ city, categoryName, activities }) => {
  const count = activities.length;

  // ── Title ──────────────────────────────────────────────────────────────
  let title: string;
  if (city && categoryName) {
    title = `${categoryName} à ${city} — Expériences | Cardnd`;
  } else if (city) {
    title = `Activités à ${city} — Expériences locales au Maroc | Cardnd`;
  } else if (categoryName) {
    title = `${categoryName} au Maroc — Activités & Expériences | Cardnd`;
  } else {
    title = 'Activités & Expériences au Maroc — Réservez en ligne | Cardnd';
  }

  // ── Description ────────────────────────────────────────────────────────
  let description: string;
  if (city && count > 0) {
    description = `${count} activité${count > 1 ? 's' : ''} disponible${count > 1 ? 's' : ''} à ${city}. Montgolfière, randonnée, gastronomie, culture… Réservez vos expériences locales en ligne sur Cardnd.`;
  } else if (city) {
    description = `Découvrez les meilleures activités et expériences à ${city}. Réservez facilement en ligne sur Cardnd.`;
  } else if (categoryName) {
    description = `Explorez les activités ${categoryName} au Maroc. Des expériences authentiques à réserver en quelques clics sur Cardnd.`;
  } else {
    description = 'Découvrez et réservez les meilleures activités au Maroc : montgolfière, randonnées, gastronomie, culture et bien plus. Cardnd — Expériences locales authentiques.';
  }
  // Keep under 160 chars
  if (description.length > 160) description = description.slice(0, 157) + '…';

  // ── Canonical ──────────────────────────────────────────────────────────
  const canonicalParams = new URLSearchParams();
  if (city) canonicalParams.set('city', city);
  const canonical = `${DOMAIN}/activities${canonicalParams.toString() ? `?${canonicalParams}` : ''}`;

  // ── JSON-LD ItemList ───────────────────────────────────────────────────
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    url: canonical,
    numberOfItems: count,
    itemListElement: activities.slice(0, 20).map((a, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${DOMAIN}/activities/details/${a._id}`,
      name: a.title,
    })),
  };

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content="index, follow" />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Cardnd" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      <meta property="og:locale" content="fr_MA" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={DEFAULT_OG_IMAGE} />

      {/* JSON-LD */}
      <script type="application/ld+json">{JSON.stringify(itemList)}</script>
    </Helmet>
  );
};

/* ─── Detail page SEO ────────────────────────────────────────────────────── */

interface DetailSEOProps {
  activity: Activity;
}

export const ActivityDetailSEO: React.FC<DetailSEOProps> = ({ activity }) => {
  const categoryName =
    typeof activity.categoryId === 'object' && activity.categoryId !== null
      ? (activity.categoryId as { name?: string }).name || ''
      : '';

  const effectivePrice =
    activity.pricingModel === 'per_person'
      ? activity.basePricePerPerson
      : activity.basePricePerGroup;

  // ── Title ──────────────────────────────────────────────────────────────
  const title = `${activity.title} à ${activity.city} — ${categoryName || 'Expérience'} | Cardnd`;

  // ── Description ────────────────────────────────────────────────────────
  let description =
    activity.descriptionShort ||
    (activity.descriptionLong ? activity.descriptionLong.slice(0, 140) : '') ||
    `${activity.title} à ${activity.city}${activity.region ? `, ${activity.region}` : ''}. Réservez cette expérience unique en ligne sur Cardnd.`;
  if (description.length > 160) description = description.slice(0, 157) + '…';

  // ── Canonical ──────────────────────────────────────────────────────────
  const canonical = `${DOMAIN}/activities/details/${activity._id}`;

  // ── OG image — first activity image or fallback ────────────────────────
  const sortedImages = (activity.images || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const ogImage = resolveActivityImg(sortedImages[0]?.url) || DEFAULT_OG_IMAGE;

  // ── Duration in ISO 8601 ───────────────────────────────────────────────
  const isoDuration = (() => {
    const h = Math.floor(activity.durationMinutes / 60);
    const m = activity.durationMinutes % 60;
    return `PT${h > 0 ? `${h}H` : ''}${m > 0 ? `${m}M` : ''}`;
  })();

  // ── JSON-LD — TouristAttraction ────────────────────────────────────────
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: activity.title,
    description: description,
    url: canonical,
    image: sortedImages.map(img => resolveActivityImg(img.url)).filter(Boolean),
    touristType: categoryName || undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: activity.city,
      ...(activity.region ? { addressRegion: activity.region } : {}),
      addressCountry: 'MA',
    },
  };

  if (effectivePrice) {
    jsonLd.offers = {
      '@type': 'Offer',
      price: String(effectivePrice),
      priceCurrency: 'MAD',
      availability: 'https://schema.org/InStock',
      url: canonical,
    };
  }

  if (activity.ratingStats?.avg && activity.ratingStats.total) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: activity.ratingStats.avg.toFixed(1),
      reviewCount: activity.ratingStats.total,
      bestRating: '5',
    };
  }

  if (activity.durationMinutes) {
    jsonLd.duration = isoDuration;
  }

  // BreadcrumbList
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: DOMAIN },
      { '@type': 'ListItem', position: 2, name: 'Activités', item: `${DOMAIN}/activities` },
      { '@type': 'ListItem', position: 3, name: activity.city, item: `${DOMAIN}/activities?city=${encodeURIComponent(activity.city)}` },
      { '@type': 'ListItem', position: 4, name: activity.title, item: canonical },
    ],
  };

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content="index, follow" />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Cardnd" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:locale" content="fr_MA" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {/* JSON-LD */}
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      <script type="application/ld+json">{JSON.stringify(breadcrumb)}</script>
    </Helmet>
  );
};
