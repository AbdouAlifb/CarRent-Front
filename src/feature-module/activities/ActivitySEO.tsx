import React from 'react';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-helmet has no bundled types; same pattern used in contact.tsx, listing-list.tsx
import { Helmet } from 'react-helmet';
import { Activity } from './types';
import { resolveActivityImg } from './activityImgUtils';
import {
  ACTIVITY_PRIVATE_ROBOTS,
  buildActivityDetailSeoMetadata,
  buildActivityGridSeoMetadata,
  CARDND_ORIGIN,
} from './activitySeoMetadata';
import { activityDetailPath } from './activityRouteUtils';

const DEFAULT_OG_IMAGE = `${CARDND_ORIGIN}/assets/cardnd-og.jpg`;

/* ─── Grid page SEO ──────────────────────────────────────────────────────── */

interface GridSEOProps {
  city?: string;
  categoryName?: string;
  activities: Activity[];
}

export const ActivityGridSEO: React.FC<GridSEOProps> = ({ city, categoryName, activities }) => {
  const count = activities.length;
  const { title, description, canonical } = buildActivityGridSeoMetadata({ city, categoryName, count });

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
      url: `${CARDND_ORIGIN}${activityDetailPath(a)}`,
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

  const { title, description, canonical } = buildActivityDetailSeoMetadata(activity);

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
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: CARDND_ORIGIN },
      { '@type': 'ListItem', position: 2, name: 'Activités', item: `${CARDND_ORIGIN}/activities` },
      { '@type': 'ListItem', position: 3, name: activity.city, item: `${CARDND_ORIGIN}/activities?city=${encodeURIComponent(activity.city)}` },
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

interface PrivatePageSEOProps {
  title: string;
}

/** Transactional activity pages must never become search-result landing pages. */
export const ActivityPrivatePageSEO: React.FC<PrivatePageSEOProps> = ({ title }) => (
  <Helmet>
    <title>{title}</title>
    <meta name="robots" content={ACTIVITY_PRIVATE_ROBOTS} />
    <meta name="googlebot" content={ACTIVITY_PRIVATE_ROBOTS} />
  </Helmet>
);
