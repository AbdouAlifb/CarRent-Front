/**
 * Feature flags — build-time kill switches (CRA env vars, baked at build).
 *
 * ACTIVITIES_ENABLED : the "Expériences" (activities) vertical.
 *   ON by default since 2026-08-28 (the launch) — the default was inverted so no
 *   env var has to be set at build time for the vertical to be visible.
 *   When OFF (REACT_APP_ACTIVITIES_ENABLED=false):
 *     - /activities/* routes are not registered → redirected to "/"
 *     - the Expériences header tab renders as a non-clickable "Bientôt" pill
 *     - activity cross-sell + wishlist tab are hidden
 *     - /activities URLs are dropped from the sitemap
 *   NO activity code is removed — set REACT_APP_ACTIVITIES_ENABLED=false and
 *   rebuild to shut it again. The backend has a matching switch
 *   (ACTIVITIES_PUBLIC_ENABLED) which is the one that actually blocks the API.
 *   This one is build-time: changing it needs a front rebuild + redeploy, unlike
 *   the backend switch which is read per request.
 */
export const ACTIVITIES_ENABLED =
  process.env.REACT_APP_ACTIVITIES_ENABLED !== 'false';
