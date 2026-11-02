/**
 * Coupon at checkout (PR-10, Decision 7). «Appliquer» validates the code with the server (`coupons.check`)
 * and shows its label and percentage. Nothing is ever subtracted in the browser: the server computes the
 * discount when the reservation is created, and the card step shows the amount it charges. So a retry can
 * never compound the discount (F1).
 */
import { getLocale, translate, type Locale } from '@/i18n';
import { formatPercent } from '@/lib/format';
import type { CouponCheck } from '@/services/domain';
import { messages } from '../../i18n';

export const normalizeCoupon = (s: string): string => s.trim().replace(/\s+/g, '').toUpperCase();

/** «Bienvenue · −10 %» (en «Bienvenue · −10%»); the label is the server's. */
export function couponSummary(c: CouponCheck, locale: Locale = getLocale()): string {
  const pct = `−${formatPercent(c.pct, locale)}`;
  return c.label ? `${c.label} · ${pct}` : pct;
}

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
