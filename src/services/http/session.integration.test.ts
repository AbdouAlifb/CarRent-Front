/**
 * Expired and refused sessions against the local backend (CK-02, AU-02, F-26): a booking is never sent once
 * the token has expired (the server would accept it as a guest's, `back/routes/reservationRoutes.js:13-31`),
 * a 401 to a request that carried the token ends the session (L1–L3 cleared, the listeners told), and signing
 * in again restores it. Every request is recorded through `fetchImpl`. Skipped unless LOCAL_API_URL is set.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import type { VehicleBookingInput, VehicleSearch, VehicleSummary } from '../domain';
import { CLIENT, LOCAL_API_URL, assertLocal, dayFromToday, installBrowserStorage, must } from './__integration__/setup';
import { createHttpApi } from './createHttpApi';
import { onSessionExpired, sessionEnded } from './session';

const ALL = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;
const search: VehicleSearch = {
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(200),
  end: dayFromToday(203),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};

/** The real token with another payload: `exp` in the past (expired) or a valid `exp` with a broken signature. */
function forge(token: string, payload: Record<string, unknown>, signature?: string): string {
  const [head, body, sig] = token.split('.');
  const claims = { ...JSON.parse(Buffer.from(must(body), 'base64url').toString()), ...payload };
  return `${head}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${signature ?? sig}`;
}

describe.skipIf(!LOCAL_API_URL)('session expiry (local backend)', () => {
  const calls: { method: string; path: string; auth: string | undefined }[] = [];
  let api: Api;
  let token = '';
  let car: VehicleSummary;
  let notices = 0;
  let off: () => void = () => {};

  const booking = (): VehicleBookingInput => ({
    vehicleId: car.id,
    search,
    delivery: { enabled: false, address: '' },
    driver: { firstName: 'Client', lastName: 'Test', email: CLIENT.email, phone: '+212 612345678', licenceYears: '5' },
  });
  const posts = () => calls.filter((c) => c.method === 'POST' && c.path === '/api/reservations');

  beforeAll(async () => {
    assertLocal(LOCAL_API_URL);
    installBrowserStorage();
    api = createHttpApi({
      baseUrl: LOCAL_API_URL,
      timeoutMs: 30_000,
      fetchImpl: (input, init) => {
        const url = new URL(String(input));
        const headers = (init?.headers ?? {}) as Record<string, string>;
        calls.push({ method: init?.method ?? 'GET', path: url.pathname, auth: headers.Authorization });
        return fetch(input, init);
      },
    });
    off = onSessionExpired(() => {
      notices += 1;
    });
    await api.auth.login(CLIENT.email, CLIENT.password);
    token = must(localStorage.getItem('jwt_token'));
    car = must((await api.vehicles.search(search, ALL)).find((c) => c.name === 'Renault Clio'), 'Renault Clio');
  });
  afterAll(() => off());
  beforeEach(async () => {
    await api.auth.login(CLIENT.email, CLIENT.password);
    localStorage.setItem('client', '{"legacy":"pii"}');
    calls.length = 0;
    notices = 0;
  });

  it('CK-02: the token expired before «Pré-autoriser» → refused, no POST /api/reservations at all', async () => {
    localStorage.setItem('jwt_token', forge(token, { exp: Math.floor(Date.now() / 1000) - 60 }));
    await expect(api.bookings.createVehicle(booking())).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Votre session a expiré. Veuillez vous reconnecter.',
    });
    expect(posts()).toEqual([]);
    expect(calls).toEqual([]);
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    expect(await api.auth.session()).toBeNull();
  });

  it('AU-02: a token the server refuses (401 on an authed read) ends the session; no booking goes out as a guest', async () => {
    localStorage.setItem('jwt_token', forge(token, {}, 'brokenSignature'));
    await expect(api.bookings.trips()).rejects.toMatchObject({ code: 'unauthorized' });
    expect(calls.some((c) => c.path === '/api/stats/client/reservations' && c.auth?.startsWith('Bearer '))).toBe(true);
    expect(notices).toBe(1);
    expect(sessionEnded()).toBe(true);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    await expect(api.bookings.createVehicle(booking())).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(posts()).toEqual([]);
    expect(notices).toBe(1);
  });

  it('a 401 on /me at boot ends the session too; signing in again restores it', async () => {
    localStorage.setItem('jwt_token', forge(token, {}, 'brokenSignature'));
    expect(await api.auth.session()).toBeNull();
    expect(notices).toBe(1);
    const user = await api.auth.login(CLIENT.email, CLIENT.password);
    expect(sessionEnded()).toBe(false);
    expect(await api.auth.session()).toMatchObject({ id: user.id });
    expect((await api.bookings.trips()).length).toBeGreaterThan(0);
    expect(notices).toBe(1);
  });

  it('a wrong password (401 on an auth endpoint) is not an expiry', async () => {
    await expect(api.auth.login(CLIENT.email, 'mauvais-mot-de-passe')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(notices).toBe(0);
    expect(localStorage.getItem('jwt_token')).toMatch(/^ey/);
    expect(sessionEnded()).toBe(false);
    expect(await api.auth.session()).not.toBeNull();
  });

  it('the voucher PDF with a refused token ends the session', async () => {
    const trips = await api.bookings.trips();
    const id = must(trips[0]).id;
    localStorage.setItem('jwt_token', forge(token, {}, 'brokenSignature'));
    await expect(api.trips.voucherPdf(id)).rejects.toMatchObject({ code: 'unauthorized' });
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
  });
});
