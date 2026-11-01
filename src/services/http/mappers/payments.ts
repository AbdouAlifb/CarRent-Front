/**
 * Payments and coupons: schemas and pure mappers (P3, P4).
 * Endpoints: GET /api/payments/config, POST /api/payments/finalize,
 * PATCH /api/reservations/:id/resume-payment (codes of PAY-11), GET /api/coupons/check.
 */
import { z } from 'zod';
import type { CouponCheck, PaymentConfig, PaymentFinalizeResult } from '../../domain';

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

/** French messages of the coupon check (the server answers in English). */
export const COUPON_MESSAGES = {
  empty: 'Saisissez un code promo.',
  notFound: 'Code promo invalide ou expiré.',
  limit: 'Ce code promo a atteint sa limite d’utilisation.',
} as const;

/** Codes of `PATCH /api/reservations/:id/resume-payment` (PaymentResumeError, RATE_UNAVAILABLE) → French text. */
export const RESUME_MESSAGES: Record<string, string> = {
  ALREADY_PAID: 'Cette réservation est déjà payée : retrouvez-la dans Mes voyages.',
  VEHICLE_UNAVAILABLE:
    'Ce véhicule n’est plus disponible sur ces dates : choisissez d’autres dates ou un autre modèle.',
  EXPIRED_CART: 'Cette réservation a expiré : refaites une réservation pour ces dates.',
  EXPIRED_DATES: 'Les dates de cette réservation sont passées : refaites une réservation.',
  NOT_RESUMABLE: 'Cette réservation ne peut plus être payée.',
  NOT_ONLINE: 'Cette réservation ne se paie pas en ligne.',
  RATE_UNAVAILABLE:
    'Le paiement dans cette devise est momentanément indisponible. Réessayez dans un instant ou payez en MAD.',
};
