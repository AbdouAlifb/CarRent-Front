import { beforeEach, describe, expect, it } from 'vitest';
import {
  FRIEND_COUPON_TTL_MS,
  friendCodeFrom,
  promoStorage,
  REFERRAL_POPUP_MAX,
  referralPopupDue,
  referralVariant,
  storedFriendCode,
} from './promoRules';
import type { MyCoupons } from '@/services/domain';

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

describe('which announcement (v1.1)', () => {
  const config = {
    enabled: true,
    welcomeEnabled: true,
    amountMad: 50,
    validityMonths: 6,
    minRentalSubtotalMad: 400,
    minOnlineChargeMad: 20,
  };
  const mine = (eligible: boolean, coupons: MyCoupons['coupons'] = []): MyCoupons => ({
    enabled: true,
    amountMad: 50,
    minRentalSubtotalMad: 400,
    minOnlineChargeMad: 20,
    welcome: { eligible, amountMad: 50, code: 'CDN-BIENVENUE' },
    coupons,
  });
  const share = (state: 'active' | 'expired'): MyCoupons['coupons'][number] => ({
    id: 's',
    kind: 'share',
    code: 'CDN-K7M4PQ',
    amountMad: 50,
    expiresAt: '',
    issuedAt: '',
    state,
    friendsCount: 0,
    shareable: state === 'active',
    shareUrl: 'u',
  });

  it('a signed-out visitor: the new-client offer, or the friend one through a link', () => {
    expect(referralVariant({ config, signedIn: false, friendCode: null, mine: undefined })).toEqual({
      kind: 'welcome',
      code: 'CDN-BIENVENUE',
    });
    expect(referralVariant({ config, signedIn: false, friendCode: 'CDN-AAAAAA', mine: undefined })).toEqual({
      kind: 'friend',
      code: 'CDN-AAAAAA',
    });
  });

  it('a signed-in client: decided by the server’s /mine.welcome', () => {
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: undefined })).toBeUndefined();
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: mine(true) })?.kind).toBe('welcome');
    expect(referralVariant({ config, signedIn: true, friendCode: 'CDN-AAAAAA', mine: mine(true) })?.kind).toBe('friend');
    // Already booked: invite friends only with a live share code, else nothing (also through a friend's link).
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: mine(false, [share('active')]) })).toEqual({
      kind: 'invite',
      code: 'CDN-K7M4PQ',
    });
    expect(
      referralVariant({ config, signedIn: true, friendCode: 'CDN-AAAAAA', mine: mine(false, [share('active')]) })?.kind,
    ).toBe('invite');
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: mine(false, [share('expired')]) })).toBeNull();
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: mine(false) })).toBeNull();
    expect(referralVariant({ config, signedIn: true, friendCode: null, mine: null })).toBeNull();
  });

  it('nothing while the offer or the welcome is off', () => {
    expect(referralVariant({ config: undefined, signedIn: false, friendCode: null, mine: undefined })).toBeNull();
    expect(referralVariant({ config: { ...config, enabled: false }, signedIn: false, friendCode: null, mine: undefined })).toBeNull();
    expect(
      referralVariant({ config: { ...config, welcomeEnabled: false }, signedIn: false, friendCode: null, mine: undefined }),
    ).toBeNull();
  });

  it('counts under the v1.1 key (a client who closed the v1 dialog hears about the welcome offer)', () => {
    localStorage.clear();
    localStorage.setItem('cardnd_referral_popup_count', String(REFERRAL_POPUP_MAX));
    expect(referralPopupDue(true, promoStorage.referralPopupCount())).toBe(true);
    promoStorage.countReferralPopup();
    expect(localStorage.getItem('cardnd_welcome_popup_count')).toBe('1');
  });
});
