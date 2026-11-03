/**
 * Boot clean-up of the old site's keys (STORAGE L3, L5, L6; Decision 21) and of an already-expired session
 * (AU-01), as `main.tsx` runs it before the first render (`bootStorage`).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bootStorage } from './index';
import { migrateLegacyStorage, readStored } from './storage';

const jwt = (exp: number) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ clientId: 'c1', exp })).replace(/=+$/, '')}.sig`;
const now = () => Math.floor(Date.now() / 1000);

describe('legacy keys at boot', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('removes `client` (L3) and `draftReservation` (L6), keeps every other key', () => {
    const kept = {
      jwt_token: jwt(now() + 3600),
      auth_client: '{"clientId":"c1"}',
      user: '{"clientId":"c1"}',
      cardnd_payment_popup_count: '1',
      appBannerDismissed: '1761210000000',
      'activity-eligibility:["a1","o1",true,"2026-11-13",{"adults":2,"children":0,"infants":0}]': 'elig1',
      'cardnd.lang': '"en"',
      'cardnd.currency': '"USD"',
      selectedCurrency: 'EUR',
    };
    for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
    localStorage.setItem('client', '{"email":"test@example.test"}');
    localStorage.setItem('draftReservation', '{"firstName":"Test","idPassportNumber":"X000"}');
    bootStorage();
    expect(localStorage.getItem('client')).toBeNull();
    expect(localStorage.getItem('draftReservation')).toBeNull();
    for (const [k, v] of Object.entries(kept)) expect(localStorage.getItem(k)).toBe(v);
  });

  it('L5: carries the old site’s currency over when the new key is not set (read once, coerced)', () => {
    localStorage.setItem('selectedCurrency', 'EUR');
    migrateLegacyStorage();
    expect(readStored('currency', 'MAD')).toBe('EUR');
    // The legacy key is left alone; the new key wins from now on.
    expect(localStorage.getItem('selectedCurrency')).toBe('EUR');
    localStorage.setItem('selectedCurrency', 'USD');
    migrateLegacyStorage();
    expect(readStored('currency', 'MAD')).toBe('EUR');
  });

  it('L5: an unknown legacy value coerces to MAD; no legacy key writes nothing', () => {
    localStorage.setItem('selectedCurrency', 'GBP');
    migrateLegacyStorage();
    expect(readStored('currency', 'X')).toBe('MAD');
    localStorage.clear();
    migrateLegacyStorage();
    expect(localStorage.getItem('cardnd.currency')).toBeNull();
  });

  it('L5: a choice already made on the new site is not overwritten', () => {
    localStorage.setItem('cardnd.currency', '"MAD"');
    localStorage.setItem('selectedCurrency', 'USD');
    migrateLegacyStorage();
    expect(readStored('currency', 'X')).toBe('MAD');
  });

  it('an already-expired session is dropped silently with L1–L3; a live one is kept', () => {
    localStorage.setItem('jwt_token', jwt(now() - 60));
    localStorage.setItem('auth_client', '{"clientId":"c1"}');
    bootStorage();
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    const live = jwt(now() + 3600);
    localStorage.setItem('jwt_token', live);
    localStorage.setItem('auth_client', '{"clientId":"c1"}');
    bootStorage();
    expect(localStorage.getItem('jwt_token')).toBe(live);
  });

  it('keeps working when storage throws (private mode)', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      expect(() => bootStorage()).not.toThrow();
    } finally {
      if (original) Object.defineProperty(window, 'localStorage', original);
    }
  });
});
