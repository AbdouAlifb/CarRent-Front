import BASE_URL from '../../config';

/**
 * Resolves an activity image URL stored as a relative path (/uploads/activities/...)
 * to a full URL served by the backend static file handler.
 */
export const resolveActivityImg = (url?: string | null): string => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${BASE_URL}/${url.replace(/^\/+/, '')}`;
};
