/**
 * CK-02 / AU-02 through the Api (scripted fetch): a booking is never sent once the token has expired (vehicle
 * and experience), the voucher PDF ends the session on a 401, `auth.logout` removes L1–L3, and the payment
 * finalize (a public route) still goes out after an expiry so an authorised card is never left unfinalized.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ExperienceBookingInput, VehicleBookingInput } from '../domain';
import { createHttpApi } from './createHttpApi';
import { onSessionExpired, signOut } from './session';

const CAR = '64b000000000000000000001';
const jwt = (exp: number) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ clientId: 'c1', exp })).replace(/=+$/, '')}.sig`;
const now = () => Math.floor(Date.now() / 1000);

interface Call {
  method: string;
  path: string;
  auth?: string;
}

function backend(routes: Record<string, () => Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push({ method, path: url.pathname, auth: (init?.headers as Record<string, string>)?.Authorization });
    const route = routes[`${method} ${url.pathname}`];
    return route ? route() : Response.json({ message: 'no route' }, { status: 404 });
  }) as typeof fetch;
  return { calls, api: createHttpApi({ baseUrl: 'http://127.0.0.1:5055', fetchImpl }) };
}

const vehicleInput: VehicleBookingInput = {
  vehicleId: CAR,
  search: {
    city: 'Marrakech',
    kind: 'car',
    start: '2026-12-13',
    end: '2026-12-17',
    pickupTime: '10:00',
    returnTime: '10:00',
    delivery: false,
  },
  delivery: { enabled: false, address: '' },
  driver: { firstName: 'Ali', lastName: 'Abdou', email: 'ali@example.com', phone: '+212612345678', licenceYears: '5' },
};

const experienceInput = {
  selection: { experienceId: 'a1', date: '2026-12-13', adults: 2, children: 0 },
  contact: { firstName: 'Ali', lastName: 'Abdou', email: 'ali@example.com', phone: '+212612345678' },
  answers: {},
  waiverAccepted: true,
  currency: 'MAD',
} as unknown as ExperienceBookingInput;

function signIn(token: string) {
  localStorage.setItem('jwt_token', token);
  localStorage.setItem('auth_client', JSON.stringify({ clientId: 'c1', _id: 'c1', clientname: 'Ali Abdou' }));
  localStorage.setItem('client', '{"legacy":"pii"}');
}

describe('session expiry through the Api', () => {
  let notices = 0;
  let off: () => void = () => {};
  beforeEach(() => {
    localStorage.clear();
    signOut();
    notices = 0;
    off = onSessionExpired(() => {
      notices += 1;
    });
  });
  afterEach(() => off());

  it('CK-02: a vehicle booking with an expired token is refused before any request (never a guest booking)', async () => {
    signIn(jwt(now() - 60));
    const b = backend({});
    await expect(b.api.bookings.createVehicle(vehicleInput)).rejects.toMatchObject({
      code: 'unauthorized',
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(b.calls).toEqual([]);
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    // Still refused afterwards (the interface may not have caught up yet): no guest booking.
    await expect(b.api.bookings.createVehicle(vehicleInput)).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(b.calls.filter((c) => c.path === '/api/reservations')).toEqual([]);
  });

  it('the experience booking too', async () => {
    signIn(jwt(now() - 60));
    const b = backend({});
    await expect(b.api.bookings.createExperience(experienceInput)).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(b.calls).toEqual([]);
    expect(notices).toBe(1);
  });

  it('the voucher PDF goes through the client: a 401 ends the session', async () => {
    signIn(jwt(now() + 3600));
    const b = backend({
      'GET /api/stats/client/reservations': () =>
        Response.json({ success: true, data: [{ _id: 'r1', status: 'confirmed', voucher: { code: 'CDN-1' } }] }),
      'GET /api/reservations/r1/voucher.pdf': () => Response.json({ error: 'Token expired' }, { status: 401 }),
    });
    await expect(b.api.trips.voucherPdf('r1')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(b.calls.at(-1)).toMatchObject({ path: '/api/reservations/r1/voucher.pdf', auth: expect.stringMatching(/^Bearer /) });
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
  });

  it('the voucher PDF of a live session is downloaded', async () => {
    signIn(jwt(now() + 3600));
    const b = backend({
      'GET /api/stats/client/reservations': () =>
        Response.json({ success: true, data: [{ _id: 'r1', status: 'confirmed', voucher: { code: 'CDN-1' } }] }),
      'GET /api/reservations/r1/voucher.pdf': () => new Response('%PDF', { status: 200 }),
    });
    const file = await b.api.trips.voucherPdf('r1');
    expect(file.fileName).toBe('bon-reservation-CDN-1.pdf');
    expect(await file.blob.text()).toBe('%PDF');
    expect(notices).toBe(0);
  });

  it('logout removes L1, L2 and L3 and keeps the other keys', async () => {
    signIn(jwt(now() + 3600));
    localStorage.setItem('selectedCurrency', 'EUR');
    localStorage.setItem('cardnd.lang', '"en"');
    const b = backend({});
    await b.api.auth.logout();
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    expect(localStorage.getItem('selectedCurrency')).toBe('EUR');
    expect(localStorage.getItem('cardnd.lang')).toBe('"en"');
    expect(notices).toBe(0);
  });

  it('an authorised card is still finalized after the session expired (public route)', async () => {
    signIn(jwt(now() - 60));
    const b = backend({
      'POST /api/payments/finalize': () =>
        Response.json({ success: true, paymentStatus: 'requires_capture', authorized: true, reservationId: 'r1' }),
    });
    await expect(b.api.bookings.createVehicle(vehicleInput)).rejects.toMatchObject({ code: 'unauthorized' });
    await b.api.payments.finalize('pi_r1');
    expect(b.calls).toEqual([{ method: 'POST', path: '/api/payments/finalize', auth: undefined }]);
  });
});
