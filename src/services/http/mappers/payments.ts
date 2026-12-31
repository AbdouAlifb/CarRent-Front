/**
 * Payments and coupons: schemas and pure mappers (P3, P4).
 * Endpoints: GET /api/payments/config, POST /api/payments/finalize,
 * PATCH /api/reservations/:id/resume-payment (codes of PAY-11), GET /api/coupons/check.
 */
import { z } from 'zod';
import { getT, messageMap, ns, translate } from '@/i18n';
import type {
  BestCoupon,
  ClientCoupon,
  CouponCheck,
  MyCoupons,
  PaymentConfig,
  PaymentFinalizeResult,
  ReferralRole,
} from '../../domain';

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

/** The welcome offer's code (v1.1): 50 MAD off a client's first booking. */
export const WELCOME_CODE = 'CDN-BIENVENUE';

/** A Cardnd client code: CDN- and 6 characters, or the welcome code (the server's shapes). */
export const isReferralCode = (raw: string) => {
  const c = raw.trim().toUpperCase().replace(/\s+/g, '');
  return c === WELCOME_CODE || /^CDN-[A-Z0-9]{6}$/.test(c);
};

/** A server role → ours; v1 roles (owner, friend) and anything unknown read as `other` (generic label). */
export const toReferralRole = (raw: string | null | undefined): ReferralRole =>
  raw === 'welcome' || raw === 'reward' ? raw : 'other';

/** The price line / checkout label of a referral code, in the current language. */
export function referralLabel(role: ReferralRole | undefined): string {
  if (role === 'welcome') return translate(ns.labels, 'line.couponWelcome');
  if (role === 'reward') return translate(ns.labels, 'line.couponReward');
  return translate(ns.labels, 'line.coupon');
}

const REFERRAL_REASONS = [
  'disabled', 'not_found', 'login_required', 'expired', 'void', 'already_used', 'in_use',
  'not_new_client', 'own_code', 'same_phone', 'welcome_phone_used', 'below_min_subtotal', 'commission_too_low',
  'budget_reached',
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
    kind: s,
    code: z.string(),
    amountMad: n,
    expiresAt: s,
    issuedAt: s,
    state: s,
    friendsCount: n,
    shareable: b,
    shareUrl: s,
  })
  .passthrough();

export const MyCouponsSchema = z
  .object({
    enabled: b,
    amountMad: n,
    minRentalSubtotalMad: n,
    minOnlineChargeMad: n,
    welcome: z.object({ eligible: b, amountMad: n, code: s }).passthrough().nullish(),
    coupons: z.array(ClientCouponSchema).nullish(),
  })
  .passthrough();

export const BestCouponSchema = z
  .object({
    coupon: z.object({ code: z.string(), amountMad: n, role: s, expiresAt: s }).passthrough().nullish(),
  })
  .passthrough();

const REWARD_STATES = ['available', 'used', 'expired', 'void'] as const;

/** A share code's state (v1.1 active | expired | void; a v1 'available' or 'used' share code is still live). */
function shareState(raw: string | null | undefined): ClientCoupon['state'] {
  if (raw === 'active' || raw === 'available' || raw === 'used') return 'active';
  return raw === 'expired' ? 'expired' : 'void';
}

export function toMyCoupons(r: z.infer<typeof MyCouponsSchema>): MyCoupons {
  const amountMad = Number(r.amountMad) || 50;
  return {
    enabled: r.enabled === true,
    amountMad,
    minRentalSubtotalMad: Number(r.minRentalSubtotalMad) || 0,
    minOnlineChargeMad: Number(r.minOnlineChargeMad) || 0,
    welcome: {
      eligible: r.welcome?.eligible === true,
      amountMad: Number(r.welcome?.amountMad) || amountMad,
      code: (r.welcome?.code || WELCOME_CODE).toUpperCase(),
    },
    coupons: (r.coupons ?? []).map((c): ClientCoupon => {
      const kind = c.kind === 'reward' ? 'reward' : 'share';
      return {
        id: c.id,
        kind,
        code: c.code,
        amountMad: Number(c.amountMad) || 0,
        expiresAt: c.expiresAt ?? '',
        issuedAt: c.issuedAt ?? '',
        state:
          kind === 'share'
            ? shareState(c.state)
            : (REWARD_STATES as readonly string[]).includes(c.state ?? '')
              ? (c.state as ClientCoupon['state'])
              : 'void',
        friendsCount: Number(c.friendsCount) || 0,
        shareable: kind === 'share' && c.shareable === true,
        shareUrl: kind === 'share' && c.shareUrl ? c.shareUrl : null,
      };
    }),
  };
}

export function toBestCoupon(r: z.infer<typeof BestCouponSchema>): BestCoupon | null {
  const c = r.coupon;
  if (!c) return null;
  return {
    code: c.code.toUpperCase(),
    amountMad: Number(c.amountMad) || 0,
    role: toReferralRole(c.role),
    expiresAt: c.expiresAt ?? '',
  };
}

/** A successful referral check → the checkout's coupon (label by role from our catalogue, amount in MAD). */
export function toReferralCheck(r: z.infer<typeof ReferralCheckSchema>): CouponCheck {
  const role = toReferralRole(r.role);
  return {
    code: (r.code ?? '').toUpperCase(),
    label: referralLabel(role),
    pct: 0,
    kind: 'referral',
    amountMad: Number(r.amountMad) || 0,
    role,
  };
}
