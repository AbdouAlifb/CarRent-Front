import { beforeEach, describe, expect, it } from 'vitest';
import {
  FRIEND_COUPON_TTL_MS,
  friendCodeFrom,
  promoStorage,
  REFERRAL_POPUP_MAX,
  referralPopupDue,
  storedFriendCode,
} from './promoRules';

describe('referral announcement (« 50 MAD offerts »)', () => {
  beforeEach(() => localStorage.clear());

  it('only when the platform enables it, at most twice', () => {
    expect(referralPopupDue(false, null)).toBe(false);
    expect(referralPopupDue(undefined, null)).toBe(false);
    expect(referralPopupDue(true, null)).toBe(true);
    expect(referralPopupDue(true, '1')).toBe(true);
    expect(referralPopupDue(true, String(REFERRAL_POPUP_MAX))).toBe(false);
  });

  it('«Plus tard» closes it for good', () => {
    promoStorage.countReferralPopup();
    expect(referralPopupDue(true, promoStorage.referralPopupCount())).toBe(true);
    promoStorage.dismissReferralPopup();
    expect(referralPopupDue(true, promoStorage.referralPopupCount())).toBe(false);
  });
});

describe('friend link (?coupon=)', () => {
  beforeEach(() => localStorage.clear());

  it('accepts the server shape only', () => {
    expect(friendCodeFrom(' cdn-k7m4pq ')).toBe('CDN-K7M4PQ');
    expect(friendCodeFrom('BIENVENUE10')).toBeNull();
    expect(friendCodeFrom(null)).toBeNull();
  });

  it('kept 60 days, then forgotten', () => {
    const now = Date.UTC(2026, 11, 30);
    promoStorage.saveFriendCode('CDN-K7M4PQ', now);
    expect(promoStorage.friendCode(now + 1000)).toBe('CDN-K7M4PQ');
    expect(promoStorage.friendCode(now + FRIEND_COUPON_TTL_MS + 1)).toBeNull();
    expect(storedFriendCode('garbage', now)).toBeNull();
    promoStorage.clearFriendCode();
    expect(promoStorage.friendCode(now)).toBeNull();
  });
});
