/**
 * Rules of the shell's promotional layers (P11), with the current site's storage keys so a visitor who
 * dismissed something on the old site does not see it again (docs/legacy-audit/STORAGE.md L7, L9, S1):
 *
 * - app banner (L9 `appBannerDismissed`, epoch ms): iPhone/iPad/iPod/Android only, hidden for 24 h after
 *   «Fermer» (Decision 22: the legacy constant is named one day but held one hour);
 * - online-payment announcement (L7 `cardnd_payment_popup_count`): home page, after 1.5 s, at most 3 times;
 * - marketing consent (S1 `marketing_modal_shown`, per tab): signed in and `marketingConsent !== true`,
 *   after 4 s; both answers set the flag.
 */
import type { MyCoupons, ReferralCouponConfig } from '@/services/domain';
import { readRaw, readRawSession, removeRaw, writeRaw, writeRawSession } from '@/services/storage';

export const APP_BANNER_KEY = 'appBannerDismissed';
export const APP_BANNER_TTL_MS = 24 * 60 * 60 * 1000;
export const PAYMENT_POPUP_KEY = 'cardnd_payment_popup_count';
export const PAYMENT_POPUP_MAX = 3;
export const PAYMENT_POPUP_DELAY_MS = 1500;
export const MARKETING_KEY = 'marketing_modal_shown';
export const MARKETING_DELAY_MS = 4000;

export const APP_STORE_URL = 'https://apps.apple.com/ma/app/cardnd/id6754260216';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.openlluna.cardnd';

export type Store = 'ios' | 'android';

/** The phone's store, from the user agent (legacy detection), or null on a computer. */
export function storeFor(userAgent: string): Store | null {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return null;
}

/** Banner shown on a phone when never dismissed, or dismissed more than 24 h ago. */
export function appBannerVisible(userAgent: string, dismissedAt: string | null, now: number): boolean {
  if (!storeFor(userAgent)) return false;
  if (!dismissedAt) return true;
  const at = Number.parseInt(dismissedAt, 10);
  return !Number.isFinite(at) || now - at > APP_BANNER_TTL_MS;
}

/** The legacy counter (`parseInt(value || '0', 10)`); anything unreadable counts as 0. */
export function popupCount(raw: string | null): number {
  const n = Number.parseInt(raw || '0', 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const paymentPopupDue = (raw: string | null) => popupCount(raw) < PAYMENT_POPUP_MAX;

/** Ask for marketing consent: signed in, not accepted yet, not asked in this tab. */
export function consentDue(user: { marketingConsent?: boolean | null } | null | undefined, shown: string | null) {
  return !!user && user.marketingConsent !== true && !shown;
}

/**
 * No promotional layer for automated browsers (crawlers, monitoring, visual tests): `navigator.webdriver`.
 * Search engines also penalise interstitials.
 */
export const automated = () => typeof navigator !== 'undefined' && navigator.webdriver === true;

/* ── Client coupons (« 50 MAD offerts », v1 2026-12-30, v1.1 2026-12-31) ── */
/**
 * v1.1 counts under a new key: the v1 dialog (« sur votre prochaine location ») said something else, and a client
 * who closed it must still hear about the welcome offer once. The v1 key `cardnd_referral_popup_count` is unused.
 */
export const REFERRAL_POPUP_KEY = 'cardnd_welcome_popup_count';
/** Shown at most twice; «Plus tard» or ✕ closes it for good. */
export const REFERRAL_POPUP_MAX = 2;
export const REFERRAL_POPUP_DELAY_MS = 1500;
/** A friend's code from a shared link (`/?coupon=CDN-XXXXXX`), offered at the next checkout. */
export const FRIEND_COUPON_KEY = 'cardnd_friend_coupon';
/** A stored friend code is forgotten after 60 days. */
export const FRIEND_COUPON_TTL_MS = 60 * 24 * 60 * 60 * 1000;

/** The referral code of a `?coupon=` query value, or null (same shape as the server: CDN- and 6 characters). */
export function friendCodeFrom(raw: string | null | undefined): string | null {
  const c = (raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
  return /^CDN-[A-Z0-9]{6}$/.test(c) ? c : null;
}

/** The stored friend code when still fresh (`CODE|epochMs`), else null. */
export function storedFriendCode(raw: string | null, now: number): string | null {
  if (!raw) return null;
  const [code, at] = raw.split('|');
  const t = Number.parseInt(at ?? '', 10);
  if (!Number.isFinite(t) || now - t > FRIEND_COUPON_TTL_MS) return null;
  return friendCodeFrom(code);
}

/** The announcement: enabled by the platform, shown fewer than twice, never after «Plus tard». */
export const referralPopupDue = (enabled: boolean | undefined, raw: string | null) =>
  enabled === true && popupCount(raw) < REFERRAL_POPUP_MAX;

/** The welcome code (v1.1), shown on the dialog's ticket. */
export const WELCOME_CODE = 'CDN-BIENVENUE';

/**
 * Which home announcement (v1.1), with the code its ticket shows:
 * - `welcome`: a signed-out visitor, or a signed-in client the server still calls eligible (`/mine.welcome`);
 * - `friend`: the same people, arrived through a friend's link (`?coupon=`);
 * - `invite`: a client who already booked and holds a live share code;
 * - null: nobody else (and nothing while the offer or the welcome is off, or `/mine` failed);
 * - undefined: not decided yet (signed in, `/mine` still loading).
 */
export type ReferralVariant = { kind: 'welcome' | 'friend' | 'invite'; code: string };
export function referralVariant(o: {
  config: ReferralCouponConfig | undefined;
  signedIn: boolean;
  friendCode: string | null;
  /** `/mine` for a signed-in client: undefined while loading, null when it failed. */
  mine: MyCoupons | null | undefined;
}): ReferralVariant | null | undefined {
  const { config, signedIn, friendCode, mine } = o;
  if (!config?.enabled || !config.welcomeEnabled) return null;
  const newClient = (code: string): ReferralVariant =>
    friendCode ? { kind: 'friend', code: friendCode } : { kind: 'welcome', code };
  if (!signedIn) return newClient(WELCOME_CODE);
  if (mine === undefined) return undefined;
  if (mine === null || !mine.enabled) return null;
  if (mine.welcome.eligible) return newClient(mine.welcome.code || WELCOME_CODE);
  const share = mine.coupons.find((c) => c.kind === 'share' && c.state === 'active');
  return share ? { kind: 'invite', code: share.code } : null;
}

/* ── Storage (guarded helpers of services/storage) ── */
export const promoStorage = {
  bannerDismissedAt: () => readRaw(APP_BANNER_KEY),
  dismissBanner: (now = Date.now()) => writeRaw(APP_BANNER_KEY, String(now)),
  paymentPopupCount: () => readRaw(PAYMENT_POPUP_KEY),
  /** Counted when shown (legacy: incremented inside the timer, before the modal opens). */
  countPaymentPopup: () => writeRaw(PAYMENT_POPUP_KEY, String(popupCount(readRaw(PAYMENT_POPUP_KEY)) + 1)),
  consentShown: () => readRawSession(MARKETING_KEY),
  markConsentShown: () => writeRawSession(MARKETING_KEY, 'true'),
  referralPopupCount: () => readRaw(REFERRAL_POPUP_KEY),
  countReferralPopup: () => writeRaw(REFERRAL_POPUP_KEY, String(popupCount(readRaw(REFERRAL_POPUP_KEY)) + 1)),
  /** «Plus tard» / ✕ : never again. */
  dismissReferralPopup: () => writeRaw(REFERRAL_POPUP_KEY, String(REFERRAL_POPUP_MAX)),
  friendCode: (now = Date.now()) => storedFriendCode(readRaw(FRIEND_COUPON_KEY), now),
  saveFriendCode: (code: string, now = Date.now()) => writeRaw(FRIEND_COUPON_KEY, `${code}|${now}`),
  clearFriendCode: () => removeRaw(FRIEND_COUPON_KEY),
};
