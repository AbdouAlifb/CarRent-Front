/**
 * Pure helpers for the vehicle online-payment flow — no React.
 * Each mirrors a backend rule exactly (see CarRent-back references inline);
 * if the backend rule changes, change it here in the same task.
 */

/**
 * Cash on delivery on the CLIENT WEB checkout. Turned off 2026-07-20: every
 * vehicle listed on the storefront comes from an agency with online payment
 * active, so the checkout no longer asks — it pays.
 *
 * The backend still accepts `cash_on_delivery` (legacy reservations + bookings
 * created by agency staff in the ERP) and the radio UI is still wired behind
 * this flag: flipping it back to `true` restores the choice, nothing else.
 */
export const CASH_ON_DELIVERY_ENABLED = false;

export type CheckoutPaymentType = 'card' | 'cash';

/** Which option the checkout starts on — 'card' whenever cash is disabled. */
export function defaultPaymentType(): CheckoutPaymentType {
  return CASH_ON_DELIVERY_ENABLED ? 'cash' : 'card';
}

/**
 * `paymentMethod` value POSTed to /api/reservations. With cash disabled the
 * front can only ever send `online_payment`, whatever the local state says —
 * this is the single place that decides, so a stale 'cash' can't leak through.
 */
export function resolvePaymentMethod(
  paymentType: CheckoutPaymentType | string
): 'online_payment' | 'cash_on_delivery' {
  if (!CASH_ON_DELIVERY_ENABLED) return 'online_payment';
  return paymentType === 'card' ? 'online_payment' : 'cash_on_delivery';
}

/** True when the checkout must run the Stripe flow rather than the cash flow. */
export function isOnlineCheckout(paymentType: CheckoutPaymentType | string): boolean {
  return resolvePaymentMethod(paymentType) === 'online_payment';
}

/**
 * Stripe PaymentIntent statuses that mean "the client's part is done".
 * Vehicle intents use manual capture (captureMethod:'manual'): after
 * confirmPayment the intent lands at `requires_capture` — the card is
 * authorized (hold placed) and the money is captured only when an agency
 * accepts. Treating only 'succeeded' as success is the legacy bug that made
 * a successful authorization look like a failure.
 */
export const PAYMENT_COMPLETE_STATUSES = ['succeeded', 'requires_capture'] as const;

export function isPaymentComplete(status: string | null | undefined): boolean {
  return !!status && (PAYMENT_COMPLETE_STATUSES as readonly string[]).includes(status);
}

/**
 * What the platform charges online at booking time, from the public config
 * (GET /api/config/platform → onlinePaymentMode). Mirrors
 * PlatformConfig.onlinePaymentConfig.mode — the ONLY dial the backend reads:
 *   'full'            → the entire reservation.totalPrice
 *   'commission_only' → just Cardnd's commission (reservation.platformFee),
 *                       the rest is cash at the agency on pickup
 *
 * NOTE the legacy `onlinePaymentConfig.percent` field is dead (kept in the
 * schema for old documents only) and is NOT exposed by any endpoint — reading
 * it always yielded undefined, which is what made this checkout silently
 * assume "100% of the total" whatever the platform was actually configured to
 * charge. Never reintroduce a percent here.
 */
export type OnlinePaymentMode = 'full' | 'commission_only';

/** Anything that isn't the explicit 'commission_only' string means full total. */
export function normalizeOnlinePaymentMode(raw: unknown): OnlinePaymentMode {
  return raw === 'commission_only' ? 'commission_only' : 'full';
}

/** Shape of POST /api/reservations/quote (reservationController.getReservationQuote). */
export interface ReservationQuote {
  totalPrice: number;
  platformFee: number;
  agencyRevenue: number;
}

/**
 * Cardnd's commission for a total the quote endpoint didn't see — it takes no
 * couponCode, so a discounted checkout has to be re-derived from the quote.
 *
 * Mirrors splitReservationCommission (services/pricingService.js): the agency's
 * cut is `netBaseSum` (+ delivery), which a coupon never touches, so
 * `agencyRevenue` is invariant and the whole discount comes out of the
 * commission:
 *   platformFee = max(0, ceil(finalTotal) − agencyRevenue)
 * With no coupon this returns quote.platformFee unchanged (the backend already
 * ceil'd totalPrice, and agencyRevenue = totalPrice − platformFee).
 *
 * Returns null when the quote is unusable — callers must then withhold the
 * amount rather than show a guess.
 */
export function previewPlatformFee(
  finalTotalMad: number,
  quote: ReservationQuote | null | undefined
): number | null {
  const total = Number(finalTotalMad);
  // `== null` guard before Number(): Number(null) is 0, which would silently
  // pass as a valid agency cut and hand back the whole total as "commission".
  const raw = quote?.agencyRevenue;
  const agencyRevenue = raw == null ? NaN : Number(raw);
  if (!Number.isFinite(total) || total < 0) return null;
  if (!Number.isFinite(agencyRevenue)) return null;
  return Math.max(0, Math.ceil(total) - agencyRevenue);
}

/**
 * Online/on-site split for the configured mode. `platformFeeMad` is required
 * for 'commission_only' (from previewPlatformFee before the reservation exists,
 * or reservation.platformFee after): without it we cannot know the charge, so
 * we fall back to the full total — the safe direction, since the backend then
 * charges less than what was displayed, never more.
 *
 * Mirrors paymentReservationService.createIntentForReservation:
 *   online = mode === 'commission_only' ? round(platformFee) : totalPrice
 */
export function computeOnlineSplit(
  totalMad: number,
  mode: OnlinePaymentMode | null | undefined,
  platformFeeMad?: number | null
) {
  const total = Math.max(0, Number(totalMad) || 0);
  // `== null` first, deliberately: Number(null) is 0, not NaN, so a
  // not-yet-known fee would otherwise read as "charge nothing online".
  const fee = platformFeeMad == null ? NaN : Number(platformFeeMad);
  if (mode !== 'commission_only' || !Number.isFinite(fee)) {
    return { onlineMad: total, onSiteMad: 0, mode: 'full' as OnlinePaymentMode };
  }
  const onlineMad = Math.max(0, Math.min(total, Math.round(fee)));
  return {
    onlineMad,
    onSiteMad: Math.max(0, total - onlineMad),
    mode: 'commission_only' as OnlinePaymentMode,
  };
}

/**
 * Authoritative on-site cash remainder for a reservation the backend has just
 * created: `payment.chargedPortionMad` is the MAD-equivalent of what the
 * PaymentIntent actually charges (set on both the MAD and the FX paths), so
 * this needs no client-side money rule at all. Falls back to 0 (fully online)
 * when the field is absent — the pre-2026-07 shape.
 */
export function onSiteRemainderMad(reservation: any): number {
  const total = Number(reservation?.totalPrice);
  // `== null` guard before Number(): Number(null) is 0, which would report the
  // ENTIRE total as still owed in cash.
  const rawCharged = reservation?.payment?.chargedPortionMad;
  const charged = rawCharged == null ? NaN : Number(rawCharged);
  if (!Number.isFinite(total) || !Number.isFinite(charged)) return 0;
  return Math.max(0, Math.round(total - charged));
}

/**
 * Pickup datetime = startDate (UTC date) + pickupTime 'HH:mm' — must match
 * cancellationPolicyService.vehiclePickupDateTime so the displayed windows are
 * the ones the refund engine will actually apply.
 */
export function vehiclePickupDateTime(startDate: string | Date, pickupTime?: string): Date {
  const d = new Date(startDate);
  const [h, m] = String(pickupTime || '12:00').split(':').map(Number);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h || 0, m || 0, 0, 0));
}

export interface RefundPolicyLine {
  tier: 'full' | 'minus_commission' | 'half';
  /** Refundable at this tier until this moment; undefined = until pickup. */
  until?: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * The refund schedule this booking will live under, fixed at booking time.
 * Mirrors cancellationPolicyService.evaluateVehicle: the backend's
 * lead_time = pickup − createdAt, which at checkout is pickup − now.
 *   lead ≤ 2 days  → full refund any time before pickup
 *   lead ≤ 4 days  → full until pickup−48h, then minus the service commission
 *   lead >  4 days → full until −48h, minus commission −48h..−24h, 50% under 24h
 */
export function refundPolicyPreview(pickup: Date, now: Date = new Date()): RefundPolicyLine[] {
  const leadTimeDays = (pickup.getTime() - now.getTime()) / DAY_MS;
  if (leadTimeDays <= 2) {
    return [{ tier: 'full' }];
  }
  const minus48h = new Date(pickup.getTime() - 48 * HOUR_MS);
  if (leadTimeDays <= 4) {
    return [{ tier: 'full', until: minus48h }, { tier: 'minus_commission' }];
  }
  const minus24h = new Date(pickup.getTime() - 24 * HOUR_MS);
  return [
    { tier: 'full', until: minus48h },
    { tier: 'minus_commission', until: minus24h },
    { tier: 'half' },
  ];
}
