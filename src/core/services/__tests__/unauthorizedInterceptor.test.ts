import axiosInstance from '../axiosInstance';
import { all_routes } from '../../../feature-module/router/all_routes';

// A JWT whose payload decodes to the given exp. Only the payload segment is read by
// `decodeJwt`, so the header/signature can be filler.
const tokenWithExp = (expSeconds: number) =>
  `x.${btoa(JSON.stringify({ clientId: 'c1', exp: expSeconds }))}.y`;

const FUTURE = tokenWithExp(Math.floor(Date.now() / 1000) + 3600);

const setLocation = (pathname: string) => {
  delete (window as any).location;
  (window as any).location = { pathname, search: '', href: '' };
};

/** The rejection half of the response interceptor registered in axiosInstance. */
const rejectHandler = (axiosInstance.interceptors.response as any).handlers[0].rejected;

const unauthorized = (url: string) => ({
  response: { status: 401 },
  config: { url, baseURL: 'https://api.cardnd.com' },
});

describe('401 handling', () => {
  beforeEach(() => {
    localStorage.clear();
    setLocation('/user/reservations');
  });

  it('wipes the session and sends the user to the real login page', async () => {
    localStorage.setItem('jwt_token', FUTURE);

    await expect(
      rejectHandler(unauthorized('/api/stats/client/reservations'))
    ).rejects.toBeDefined();

    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(window.location.href.startsWith(all_routes.login)).toBe(true);
  });

  it('ignores a 401 when no session was sent', async () => {
    // An anonymous visitor hitting a protected endpoint should not be bounced.
    await expect(
      rejectHandler(unauthorized('/api/stats/client/reservations'))
    ).rejects.toBeDefined();

    expect(window.location.href).toBe('');
  });

  it('leaves login failures alone', async () => {
    localStorage.setItem('jwt_token', FUTURE);

    await expect(
      rejectHandler(unauthorized('/api/client/auth/login'))
    ).rejects.toBeDefined();

    // Bad credentials must not destroy an existing session or reload the form.
    expect(localStorage.getItem('jwt_token')).toBe(FUTURE);
    expect(window.location.href).toBe('');
  });

  it('passes non-401 errors straight through', async () => {
    localStorage.setItem('jwt_token', FUTURE);

    await expect(
      rejectHandler({ response: { status: 500 }, config: { url: '/api/cars' } })
    ).rejects.toBeDefined();

    expect(localStorage.getItem('jwt_token')).toBe(FUTURE);
    expect(window.location.href).toBe('');
  });
});
