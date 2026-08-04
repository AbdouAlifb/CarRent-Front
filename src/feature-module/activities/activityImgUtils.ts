import BASE_URL from '../../config';

interface ActivityImageAltSource {
  title?: string | null;
  city?: string | null;
}

interface ActivityImageAltValue {
  alt?: string | null;
}

/**
 * Resolves an activity image URL stored as a relative path (/uploads/activities/...)
 * to a full URL served by the backend static file handler.
 */
export const resolveActivityImg = (url?: string | null): string => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${BASE_URL}/${url.replace(/^\/+/, '')}`;
};

/**
 * Uses editorial alt text first, with a stable catalog fallback for legacy
 * activity images that predate dashboard alt-text editing.
 */
export const activityImageAlt = (
  activity?: ActivityImageAltSource | null,
  image?: ActivityImageAltValue | null
): string => {
  const authoredAlt = image?.alt?.trim();
  if (authoredAlt) return authoredAlt;

  const title = activity?.title?.trim() || '';
  const city = activity?.city?.trim() || '';
  const titleAlreadyNamesCity = title && city
    ? title.toLocaleLowerCase().includes(city.toLocaleLowerCase())
    : false;

  return [title, titleAlreadyNamesCity ? '' : city].filter(Boolean).join(' — ');
};
