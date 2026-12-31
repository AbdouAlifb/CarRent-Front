/**
 * Coupon at checkout (PR-10, Decision 7). «Appliquer» validates the code with the server (`coupons.check`)
 * and shows its label and percentage. Nothing is ever subtracted in the browser: the server computes the
 * discount when the reservation is created, and the card step shows the amount it charges. So a retry can
 * never compound the discount (F1).
 */
import { getLocale, ns, translate, type Locale } from '@/i18n';
import { formatPercent } from '@/lib/format';
import type { BestCoupon, CouponCheck, ReferralRole } from '@/services/domain';
import { messages } from '../../i18n';

export const normalizeCoupon = (s: string): string => s.trim().replace(/\s+/g, '').toUpperCase();

/**
 * «Bienvenue · −10 %» (en «Bienvenue · −10%»); the label is the server's. A referral code (fixed amount, taken
 * off Cardnd's commission) reads «Coupon Cardnd · −50 MAD», formatted by `money` when given.
 */
export function couponSummary(
  c: CouponCheck,
  locale: Locale = getLocale(),
  money: (mad: number) => string = (mad) => `${mad} MAD`,
): string {
  const off = c.kind === 'referral' ? `−${money(c.amountMad ?? 0)}` : `−${formatPercent(c.pct, locale)}`;
  return c.label ? `${c.label} · ${off}` : off;
}

export const isReferral = (c: CouponCheck | null | undefined): c is CouponCheck & { kind: 'referral' } =>
  c?.kind === 'referral';

/** The label of a Cardnd code by role (« Offre de bienvenue », « Coupon parrainage », else « Coupon Cardnd »). */
export function roleLabel(role: ReferralRole | undefined): string {
  if (role === 'welcome') return translate(ns.labels, 'line.couponWelcome');
  if (role === 'reward') return translate(ns.labels, 'line.couponReward');
  return translate(ns.labels, 'line.coupon');
}

/**
 * The code `/best` gave, as an applied coupon (v1.1 pre-apply, no extra check: the server checks it again in the
 * vehicle quote and at booking). Its amount is the full one; a vehicle page shows the quote's figure instead.
 */
export const fromOffer = (offer: BestCoupon): CouponCheck => ({
  code: normalizeCoupon(offer.code),
  label: roleLabel(offer.role),
  pct: 0,
  kind: 'referral',
  amountMad: offer.amountMad,
  role: offer.role,
});

/** The error of a typed code that was not validated, in the current language. */
export const notAppliedMessage = (): string => translate(messages, 'coupon.notApplied');

/**
 * What the booking sends: the applied code while the field still shows it; nothing for an empty field;
 * an error for a typed code that was not validated (never sent blind).
 */
export function couponToSend(input: string, applied: CouponCheck | null): { code?: string; error?: string } {
  const typed = normalizeCoupon(input);
  if (!typed) return {};
  if (applied && applied.code === typed) return { code: applied.code };
  return { error: notAppliedMessage() };
}
