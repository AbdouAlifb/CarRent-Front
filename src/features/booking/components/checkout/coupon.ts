/**
 * Coupon at checkout (PR-10, Decision 7). «Appliquer» validates the code with the server (`coupons.check`)
 * and shows its label and percentage. Nothing is ever subtracted in the browser: the server computes the
 * discount when the reservation is created, and the card step shows the amount it charges. So a retry can
 * never compound the discount (F1).
 */
import type { CouponCheck } from '@/services/domain';

export const normalizeCoupon = (s: string): string => s.trim().replace(/\s+/g, '').toUpperCase();

/** «Bienvenue · −10 %» */
export function couponSummary(c: CouponCheck): string {
  const pct = `−${c.pct.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}\u00A0%`;
  return c.label ? `${c.label} · ${pct}` : pct;
}

export const NOT_APPLIED = 'Appuyez sur « Appliquer » pour valider ce code, ou videz le champ.';

/**
 * What the booking sends: the applied code while the field still shows it; nothing for an empty field;
 * an error for a typed code that was not validated (never sent blind).
 */
export function couponToSend(input: string, applied: CouponCheck | null): { code?: string; error?: string } {
  const typed = normalizeCoupon(input);
  if (!typed) return {};
  if (applied && applied.code === typed) return { code: applied.code };
  return { error: NOT_APPLIED };
}
