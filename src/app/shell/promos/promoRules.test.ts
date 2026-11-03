import { beforeEach, describe, expect, it } from 'vitest';
import {
  APP_BANNER_KEY,
  APP_BANNER_TTL_MS,
  appBannerVisible,
  consentDue,
  MARKETING_KEY,
  PAYMENT_POPUP_KEY,
  paymentPopupDue,
  popupCount,
  promoStorage,
  storeFor,
} from './promoRules';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36';

describe('app banner (L9 appBannerDismissed, 24 h)', () => {
  const now = 1_800_000_000_000;
  it('shows on phones only', () => {
    expect(storeFor(IPHONE)).toBe('ios');
    expect(storeFor(ANDROID)).toBe('android');
    expect(storeFor(DESKTOP)).toBeNull();
    expect(appBannerVisible(DESKTOP, null, now)).toBe(false);
    expect(appBannerVisible(IPHONE, null, now)).toBe(true);
  });
  it('stays hidden for 24 h after dismissal, then comes back', () => {
    expect(appBannerVisible(ANDROID, String(now - 60 * 60 * 1000), now)).toBe(false);
    expect(appBannerVisible(ANDROID, String(now - APP_BANNER_TTL_MS), now)).toBe(false);
    expect(appBannerVisible(ANDROID, String(now - APP_BANNER_TTL_MS - 1), now)).toBe(true);
  });
  it('treats an unreadable value as never dismissed', () => {
    expect(appBannerVisible(IPHONE, 'abc', now)).toBe(true);
  });
});

describe('payment announcement (L7, at most 3 times)', () => {
  it('reads the legacy counter', () => {
    expect(popupCount(null)).toBe(0);
    expect(popupCount('2')).toBe(2);
    expect(popupCount('x')).toBe(0);
    expect(paymentPopupDue(null)).toBe(true);
    expect(paymentPopupDue('2')).toBe(true);
    expect(paymentPopupDue('3')).toBe(false);
  });
});

describe('marketing consent (S1)', () => {
  it('asks signed-in clients who did not accept, once per tab', () => {
    expect(consentDue(null, null)).toBe(false);
    expect(consentDue({ marketingConsent: true }, null)).toBe(false);
    expect(consentDue({ marketingConsent: false }, null)).toBe(true);
    expect(consentDue({ marketingConsent: null }, null)).toBe(true);
    expect(consentDue({}, null)).toBe(true);
    expect(consentDue({ marketingConsent: false }, 'true')).toBe(false);
  });
});

describe('storage under the legacy keys', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  it('counts the announcement and the banner dismissal', () => {
    promoStorage.countPaymentPopup();
    promoStorage.countPaymentPopup();
    expect(localStorage.getItem(PAYMENT_POPUP_KEY)).toBe('2');
    promoStorage.countPaymentPopup();
    expect(paymentPopupDue(promoStorage.paymentPopupCount())).toBe(false);
    promoStorage.dismissBanner(1234);
    expect(localStorage.getItem(APP_BANNER_KEY)).toBe('1234');
  });
  it('flags the consent modal for the tab', () => {
    expect(promoStorage.consentShown()).toBeNull();
    promoStorage.markConsentShown();
    expect(sessionStorage.getItem(MARKETING_KEY)).toBe('true');
  });
});
