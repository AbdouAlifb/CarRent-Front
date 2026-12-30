/**
 * Payments and coupons: schemas and pure mappers (P3, P4).
 * Endpoints: GET /api/payments/config, POST /api/payments/finalize,
 * PATCH /api/reservations/:id/resume-payment (codes of PAY-11), GET /api/coupons/check.
 */
import { z } from 'zod';
import { getT, messageMap, ns } from '@/i18n';
import type { BestCoupon, ClientCoupon, CouponCheck, MyCoupons, PaymentConfig, PaymentFinalizeResult } from '../../domain';

const s = z.string().nullish();
const n = z.number().nullish();
const b = z.boolean().nullish();

export const PaymentConfigSchema = z.object({ configured: b, publishableKey: s, currency: s }).passthrough();

export function toPaymentConfig(c: z.infer<typeof PaymentConfigSchema>): PaymentConfig {
  const key = c.publishableKey?.trim() || null;
  return { provider: 'stripe', publishableKey: key, configured: c.configured === true && !!key };
}

export const FinalizeSchema = z
  .object({ success: b, paymentStatus: s, authorized: b, reservationId: s, reservationStatus: s })
  .passthrough();

/** PAY-04: a payment is complete when Stripe holds (`requires_capture`) or took (`succeeded`) the money. */
export const isPaidStatus = (status: string | null | undefined) =>
  status === 'requires_capture' || status === 'succeeded';

export function toFinalizeResult(r: z.infer<typeof FinalizeSchema>): PaymentFinalizeResult {
  const status = r.paymentStatus ?? 'unknown';
  return { status, paid: isPaidStatus(status), reservationId: r.reservationId ?? undefined };
}

export const CouponCheckSchema = z
  .object({
    success: b,
    data: z.object({ code: z.string(), label: s, clientDiscountPct: n }).passthrough(),
  })
  .passthrough();

export function toCouponCheck(r: z.infer<typeof CouponCheckSchema>): CouponCheck {
  return {
    code: r.data.code.trim().toUpperCase(),
    label: r.data.label?.trim() ?? '',
    pct: Math.max(0, Number(r.data.clientDiscountPct) || 0),
  };
}

/** Messages of the coupon check (the server answers in English), current language. */
export const COUPON_MESSAGES = messageMap(ns.errors, {
  empty: 'coupon.empty',
  notFound: 'coupon.notFound',
  limit: 'coupon.limit',
});

/** Codes of `PATCH /api/reservations/:id/resume-payment` (PaymentResumeError, RATE_UNAVAILABLE) → our text. */
export const RESUME_MESSAGES: Readonly<Record<string, string>> = messageMap(ns.errors, {
  ALREADY_PAID: 'resume.ALREADY_PAID',
  VEHICLE_UNAVAILABLE: 'resume.VEHICLE_UNAVAILABLE',
  EXPIRED_CART: 'resume.EXPIRED_CART',
  EXPIRED_DATES: 'resume.EXPIRED_DATES',
  NOT_RESUMABLE: 'resume.NOT_RESUMABLE',
  NOT_ONLINE: 'resume.NOT_ONLINE',
  RATE_UNAVAILABLE: 'resume.RATE_UNAVAILABLE',
  COUPON_MOVED: 'resume.COUPON_MOVED',
});

/* ── Client referral coupon (« 50 MAD offerts », /api/client-coupons) ── */

/** A referral code: CDN- and 6 characters (the server's shape). */
export const isReferralCode = (raw: string) => /^CDN-[A-Z0-9]{6}$/.test(raw.trim().toUpperCase().replace(/\s+/g, ''));

const REFERRAL_REASONS = [
  'disabled', 'not_found', 'login_required', 'expired', 'void', 'already_used', 'in_use',
  'not_new_client', 'same_phone', 'below_min_subtotal', 'commission_too_low', 'budget_reached',
] as const;

/** A refusal reason of the server → our text in the current language (the server's French text as a fallback). */
export function referralMessage(reason: string | null | undefined, fallback?: string | null, minMad = 400): string {
  const t = getT(ns.errors) as unknown as (k: string, p?: Record<string, unknown>) => string;
  if (reason && (REFERRAL_REASONS as readonly string[]).includes(reason)) {
    return t(`coupon.referral.${reason}`, reason === 'below_min_subtotal' ? { min: minMad } : undefined);
  }
  return fallback?.trim() || t('coupon.notFound');
}

export const ReferralCheckSchema = z
  .object({
    ok: b,
    code: s,
    role: s,
    amountMad: n,
    minRentalSubtotalMad: n,
    reason: s,
    message: s,
  })
  .passthrough();

const ClientCouponSchema = z
  .object({
    id: z.string(),
    code: z.string(),
    amountMad: n,
    expiresAt: s,
    issuedAt: s,
    state: s,
    ownerUsed: b,
    friendsCount: n,
    shareable: b,
    shareUrl: s,
  })
  .passthrough();

export const MyCouponsSchema = z
  .object({ enabled: b, amountMad: n, minRentalSubtotalMad: n, coupons: z.array(ClientCouponSchema).nullish() })
  .passthrough();

export const BestCouponSchema = z
  .object({
    coupon: z.object({ code: z.string(), amountMad: n, role: s, expiresAt: s }).passthrough().nullish(),
  })
  .passthrough();

const STATES = ['available', 'used', 'expired', 'void'] as const;

export function toMyCoupons(r: z.infer<typeof MyCouponsSchema>): MyCoupons {
  return {
    enabled: r.enabled === true,
    amountMad: Number(r.amountMad) || 50,
    minRentalSubtotalMad: Number(r.minRentalSubtotalMad) || 0,
    coupons: (r.coupons ?? []).map(
      (c): ClientCoupon => ({
        id: c.id,
        code: c.code,
        amountMad: Number(c.amountMad) || 0,
        expiresAt: c.expiresAt ?? '',
        issuedAt: c.issuedAt ?? '',
        state: (STATES as readonly string[]).includes(c.state ?? '') ? (c.state as ClientCoupon['state']) : 'void',
        ownerUsed: c.ownerUsed === true,
        friendsCount: Number(c.friendsCount) || 0,
        shareable: c.shareable === true,
        shareUrl: c.shareUrl ?? '',
      }),
    ),
  };
}

export function toBestCoupon(r: z.infer<typeof BestCouponSchema>): BestCoupon | null {
  const c = r.coupon;
  if (!c) return null;
  return {
    code: c.code.toUpperCase(),
    amountMad: Number(c.amountMad) || 0,
    role: c.role === 'friend' ? 'friend' : 'owner',
    expiresAt: c.expiresAt ?? '',
  };
}

/** A successful referral check → the checkout's coupon (label from our catalogue, amount in MAD). */
export function toReferralCheck(r: z.infer<typeof ReferralCheckSchema>, label: string): CouponCheck {
  return { code: (r.code ?? '').toUpperCase(), label, pct: 0, kind: 'referral', amountMad: Number(r.amountMad) || 0 };
}
