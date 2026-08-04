/**
 * Feature flags — build-time kill switches (CRA env vars, baked at build).
 *
 * ACTIVITIES_ENABLED : the "Expériences" (activities) vertical.
 *   OFF by default so the vertical stays invisible until we launch it publicly.
 *   When OFF:
 *     - /activities/* routes are not registered → redirected to "/"
 *     - the Expériences header tab renders as a non-clickable "Bientôt" pill
 *     - activity cross-sell + wishlist tab are hidden
 *     - /activities URLs are dropped from the sitemap
 *   NO activity code is removed — flip REACT_APP_ACTIVITIES_ENABLED=true and
 *   rebuild to bring it all back. The backend has a matching switch
 *   (ACTIVITIES_PUBLIC_ENABLED) which is the one that actually blocks the API.
 */
export const ACTIVITIES_ENABLED =
  process.env.REACT_APP_ACTIVITIES_ENABLED === 'true';
