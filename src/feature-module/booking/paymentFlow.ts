/**
 * Pure helpers for the vehicle online-payment flow — no React.
 * Each mirrors a backend rule exactly (see CarRent-back references inline);
 * if the backend rule changes, change it here in the same task.
 */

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
 * Online/on-site split under the platform's partial online-payment percent
 * (GET /api/config/platform → onlinePaymentPercent; 100 = full total online).
 * Mirrors paymentReservationService.createIntentForReservation:
 *   online = percent >= 100 ? total : Math.round(total × percent / 100)
 */
export function computeOnlineSplit(totalMad: number, percent: number | null | undefined) {
  const total = Number(totalMad) || 0;
  let pct = Number(percent);
  if (!Number.isFinite(pct) || pct < 1 || pct > 100) pct = 100;
  const onlineMad = pct >= 100 ? total : Math.round((total * pct) / 100);
  return { onlineMad, onSiteMad: Math.max(0, total - onlineMad), percent: pct };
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
