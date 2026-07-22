import { Activity } from './types';

const LEGACY_ACTIVITY_DETAILS_BASE = '/activities/details';

export const toActivityPathSlug = (value: string | undefined, fallback: string): string => {
  const slug = (value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
};

/**
 * New records use a descriptive public URL. Legacy records remain reachable by
 * their established route until the additive SEO-field backfill is applied.
 */
export const activityDetailPath = (activity: Pick<Activity, '_id' | 'publicId' | 'slug' | 'citySlug' | 'title' | 'city'>): string => {
  if (!activity.publicId) return `${LEGACY_ACTIVITY_DETAILS_BASE}/${encodeURIComponent(activity._id)}`;

  const citySlug = activity.citySlug || toActivityPathSlug(activity.city, 'morocco');
  const activitySlug = activity.slug || toActivityPathSlug(activity.title, 'experience');
  return `/activities/${encodeURIComponent(citySlug)}/${encodeURIComponent(activitySlug)}/${encodeURIComponent(activity.publicId)}`;
};
