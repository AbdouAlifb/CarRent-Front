/**
 * Session keys and expiry (CK-02, AU-01, AU-02, STORAGE §2): which keys every logout path removes, the silent
 * boot drop of an already-expired token, and the one-time notice when the session expires during the visit.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSession,
  dropExpiredSession,
  expireSession,
  onSessionExpired,
  readToken,
  saveSession,
  sessionEnded,
  signOut,
} from './session';

const jwt = (exp: number) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ clientId: 'c1', exp })).replace(/=+$/, '')}.sig`;
const now = () => Math.floor(Date.now() / 1000);
const LIVE = jwt(now() + 3600);
const EXPIRED = jwt(now() - 60);

/** Keys of the old site and of this app that no logout path touches (STORAGE §2 matrix). */
const KEPT: Record<string, string> = {
  selectedCurrency: 'EUR',
  draftReservation: '{"firstName":"Test"}',
  user: '{"clientId":"c1"}',
  cardnd_payment_popup_count: '2',
  appBannerDismissed: '1761210000000',
  'activity-eligibility:["a1","o1",true,"2026-11-13",{"adults":2,"children":0,"infants":0}]': 'elig1',
  'cardnd.lang': '"en"',
  'cardnd.currency': '"EUR"',
  'cardnd.vehicleSearch': '{"city":"Marrakech"}',
};

function signIn(token = LIVE) {
  localStorage.setItem('jwt_token', token);
  localStorage.setItem('auth_client', JSON.stringify({ clientId: 'c1', _id: 'c1', clientname: 'Client Test' }));
  localStorage.setItem('client', '{"legacy":"pii"}');
}

const keys = () => Object.keys(localStorage).sort();

describe('session keys and expiry', () => {
  let unsubscribe: () => void = () => {};
  let notices = 0;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    signOut(); // a fresh visit: nothing has expired yet
    notices = 0;
    unsubscribe = onSessionExpired(() => {
      notices += 1;
    });
    for (const [k, v] of Object.entries(KEPT)) localStorage.setItem(k, v);
    sessionStorage.setItem('rating_modal_shown_c1', 'true');
  });
  afterEach(() => unsubscribe());

  it('every logout path removes L1, L2 and L3, and keeps every other key', () => {
    for (const end of [clearSession, signOut, expireSession]) {
      signIn();
      end();
      expect(localStorage.getItem('jwt_token')).toBeNull();
      expect(localStorage.getItem('auth_client')).toBeNull();
      expect(localStorage.getItem('client')).toBeNull();
      expect(keys()).toEqual(Object.keys(KEPT).sort());
      expect(sessionStorage.getItem('rating_modal_shown_c1')).toBe('true');
    }
  });

  it('a live token is read as is and nothing is told', () => {
    signIn();
    expect(readToken()).toBe(LIVE);
    expect(notices).toBe(0);
    expect(sessionEnded()).toBe(false);
  });

  it('an expired token found during the visit ends the session: cleared, told once, ended until a sign-in', () => {
    signIn(EXPIRED);
    expect(readToken()).toBeNull();
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    expect(notices).toBe(1);
    expect(sessionEnded()).toBe(true);
    // Several calls failing together (parallel 401s): one notice.
    expireSession();
    expect(readToken()).toBeNull();
    expect(notices).toBe(1);
    // Signing in again starts a new session.
    saveSession(LIVE, { clientId: 'c1', clientname: 'Client Test' });
    expect(sessionEnded()).toBe(false);
    expect(readToken()).toBe(LIVE);
    expireSession();
    expect(notices).toBe(2);
  });

  it('saving the client alone (profile refresh) does not count as a sign-in', () => {
    signIn(EXPIRED);
    readToken();
    saveSession(null, { clientId: 'c1', clientname: 'Renamed' });
    expect(sessionEnded()).toBe(true);
  });

  it('a sign-out is not an expiry', () => {
    signIn(EXPIRED);
    readToken();
    expect(sessionEnded()).toBe(true);
    signOut();
    expect(sessionEnded()).toBe(false);
    expect(notices).toBe(1);
  });

  it('at boot, an already-expired token is dropped silently (AU-01: signed out, same page)', () => {
    signIn(EXPIRED);
    dropExpiredSession();
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    expect(notices).toBe(0);
    expect(sessionEnded()).toBe(false);
    expect(keys()).toEqual(Object.keys(KEPT).sort());
  });

  it('at boot, a live session is kept', () => {
    signIn();
    dropExpiredSession();
    expect(localStorage.getItem('jwt_token')).toBe(LIVE);
    expect(localStorage.getItem('auth_client')).not.toBeNull();
  });

  it('a failing listener does not stop the others', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    unsubscribe();
    const off = onSessionExpired(() => {
      throw new Error('boom');
    });
    unsubscribe = onSessionExpired(() => {
      notices += 1;
    });
    signIn(EXPIRED);
    readToken();
    expect(notices).toBe(1);
    expect(spy).toHaveBeenCalledOnce();
    off();
    spy.mockRestore();
  });
});
