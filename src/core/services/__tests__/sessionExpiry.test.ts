import { all_routes } from '../../../feature-module/router/all_routes';
import {
  REDIRECT_PARAM,
  SESSION_EXPIRED_FLAG,
  SESSION_EXPIRED_VALUE,
  isAuthEndpoint,
  isOnAuthPage,
  redirectToLogin,
} from '../sessionExpiry';

// jsdom refuses real navigation, so window.location is replaced with a plain object
// whose `href` we can assert on.
const setLocation = (pathname: string, search = '') => {
  delete (window as any).location;
  (window as any).location = { pathname, search, href: '' };
};

describe('redirectToLogin', () => {
  it('targets the route that actually exists', () => {
    // The regression this guards: the 401 handler used to send users to `/login`,
    // which no <Route> declares, so `path: "*"` bounced them to the homepage.
    expect(all_routes.login).toBe('/authentication/login');

    setLocation('/user/reservations');
    redirectToLogin();

    expect(window.location.href.startsWith(all_routes.login)).toBe(true);
  });

  it('flags the reason and carries the return path', () => {
    setLocation('/user/reservations', '?tab=past');
    redirectToLogin('/user/reservations?tab=past');

    const query = new URLSearchParams(window.location.href.split('?')[1]);
    expect(query.get(SESSION_EXPIRED_FLAG)).toBe(SESSION_EXPIRED_VALUE);
    expect(query.get(REDIRECT_PARAM)).toBe('/user/reservations?tab=past');
  });

  it('does nothing when already on an auth page', () => {
    // Otherwise a 401 raised from the login screen reloads it in a loop.
    setLocation(all_routes.login);
    redirectToLogin();

    expect(window.location.href).toBe('');
  });

  it('never sets an auth page as the return path', () => {
    setLocation('/pages/booking-detail');
    redirectToLogin(all_routes.register);

    const query = new URLSearchParams(window.location.href.split('?')[1]);
    expect(query.get(REDIRECT_PARAM)).toBeNull();
  });
});

describe('isOnAuthPage', () => {
  it.each([
    all_routes.login,
    all_routes.register,
    all_routes.forgotPassword,
    all_routes.resetPassword,
  ])('recognises %s', (path) => {
    expect(isOnAuthPage(path)).toBe(true);
  });

  it('rejects ordinary pages', () => {
    expect(isOnAuthPage('/user/reservations')).toBe(false);
  });
});

describe('isAuthEndpoint', () => {
  it.each([
    '/api/client/auth/login',
    '/api/client/auth/register',
    '/api/client/auth/google',
    '/api/client/auth/forgot-password',
    '/api/client/auth/reset-password',
  ])('excludes %s from session-expiry handling', (url) => {
    // A 401 there means "wrong credentials" — reloading the page would wipe the
    // form the user is typing into.
    expect(isAuthEndpoint(url)).toBe(true);
  });

  it('treats data endpoints as session-bearing', () => {
    expect(isAuthEndpoint('/api/stats/client/reservations')).toBe(false);
    expect(isAuthEndpoint(undefined)).toBe(false);
  });
});
