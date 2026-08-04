// src/core/services/sessionExpiry.ts
//
// One place that decides where a client goes when their session dies.
//
// Why this exists: the 401 handler used to send people to `/login`, which is not a
// route — `all_routes.login` is `/authentication/login`, and `router.link.tsx` ends
// with a `path: "*"` catch-all that redirects to `/`. So an expired token silently
// dropped the user on the homepage with no message and no way to understand why.
//
// Kept free of imports other than the route table so it can be called from the axios
// interceptor without deepening the existing axiosInstance <-> authService cycle.
import { all_routes } from '../../feature-module/router/all_routes';

/** Query flag the login page reads to explain why the user landed there. */
export const SESSION_EXPIRED_FLAG = 'session';
export const SESSION_EXPIRED_VALUE = 'expired';
/** Query key carrying the path to return to after a successful re-login. */
export const REDIRECT_PARAM = 'redirect';

const AUTH_PATHS = [
  all_routes.login,
  all_routes.register,
  all_routes.forgotPassword,
  all_routes.resetPassword,
];

/** True when the browser already sits on an authentication page. */
export function isOnAuthPage(pathname: string = window.location.pathname): boolean {
  return AUTH_PATHS.some((p) => pathname.startsWith(p));
}

/**
 * Hard-navigate to the real login page, carrying the current location so the user can
 * resume, and a flag so the page can tell them their session expired.
 *
 * No-ops when already on an auth page — otherwise a 401 fired from a login screen
 * would reload it in a loop.
 */
export function redirectToLogin(from: string = window.location.pathname + window.location.search): void {
  if (isOnAuthPage()) return;

  const params = new URLSearchParams();
  params.set(SESSION_EXPIRED_FLAG, SESSION_EXPIRED_VALUE);
  if (from && !isOnAuthPage(from)) params.set(REDIRECT_PARAM, from);

  window.location.href = `${all_routes.login}?${params.toString()}`;
}

/** Auth endpoints whose 401 means "wrong credentials", not "session expired". */
const AUTH_ENDPOINT_MARKERS = [
  '/auth/login',
  '/auth/register',
  '/auth/google',
  '/forgot-password',
  '/reset-password',
];

export function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return AUTH_ENDPOINT_MARKERS.some((marker) => url.includes(marker));
}
