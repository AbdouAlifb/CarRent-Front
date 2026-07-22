import { Activity } from './types';
import { activityDetailPath } from './activityRouteUtils';

export const CARDND_ORIGIN = 'https://cardnd.com';
export const ACTIVITY_PRIVATE_ROBOTS = 'noindex, nofollow';

export interface ActivitySeoMetadata {
  title: string;
  description: string;
  canonical: string;
}

const clipDescription = (description: string): string =>
  description.length > 160 ? `${description.slice(0, 157)}…` : description;

export const buildActivityGridSeoMetadata = ({
  city,
  categoryName,
  count,
}: {
  city?: string;
  categoryName?: string;
  count: number;
}): ActivitySeoMetadata => {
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

  const canonicalParams = new URLSearchParams();
  if (city) canonicalParams.set('city', city);

  return {
    title,
    description: clipDescription(description),
    canonical: `${CARDND_ORIGIN}/activities${canonicalParams.toString() ? `?${canonicalParams}` : ''}`,
  };
};

export const buildActivityDetailSeoMetadata = (activity: Activity): ActivitySeoMetadata => {
  const categoryName =
    typeof activity.categoryId === 'object' && activity.categoryId !== null
      ? activity.categoryId.name || ''
      : '';

  const description =
    activity.descriptionShort ||
    (activity.descriptionLong ? activity.descriptionLong.slice(0, 140) : '') ||
    `${activity.title} à ${activity.city}${activity.region ? `, ${activity.region}` : ''}. Réservez cette expérience unique en ligne sur Cardnd.`;

  return {
    title: `${activity.title} à ${activity.city} — ${categoryName || 'Expérience'} | Cardnd`,
    description: clipDescription(description),
    canonical: `${CARDND_ORIGIN}${activityDetailPath(activity)}`,
  };
};
