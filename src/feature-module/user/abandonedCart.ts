/**
 * Unfinished-checkout ("panier") rules for the client history page.
 *
 * A cart is a reservation the client reached the payment step for and never
 * paid: `awaiting_payment` at first, then `abandoned` once the backend's
 * paymentExpiryWorker sweeps it (30 min). It was never sent to any agency, so
 * it is not a booking — it must not offer the booking actions (review, extend,
 * cancel), and it gets its own two: resume, or clear it off the list.
 *
 * The membership + resumability rules are duplicated from the backend
 * (paymentReservationService.RESUMABLE_STATUSES / isPickupStillAhead) rather
 * than fetched, so the card can render without a round-trip. The backend stays
 * authoritative — it re-checks both and answers with a typed code — so the
 * worst a drift here can do is offer a button that then explains itself.
 * If one moves, move the other.
 */

export const CART_STATUSES = ["abandoned", "awaiting_payment"] as const;

/** True when this row is an unfinished checkout rather than a real booking. */
export function isCartReservation(reservation?: { status?: string; supplyType?: string } | null): boolean {
  if (!reservation) return false;
  // Activities have their own payment lifecycle and their own cancel endpoint.
  if (reservation.supplyType === "activity") return false;
  return CART_STATUSES.includes(reservation.status as (typeof CART_STATUSES)[number]);
}

/**
 * True while the pickup DAY has not passed.
 *
 * Day granularity in UTC, matching the backend exactly: `pickupTime` is a bare
 * "HH:mm" with no zone and Morocco's offset is not fixed, so combining the two
 * would invent a timezone bug for a few hours of precision. Generous by at most
 * a day, and never wrong in the direction that matters — it never offers to
 * resume a cart whose pickup day is behind us.
 */
export function canResumeCart(startDate?: string | Date | null, now: Date = new Date()): boolean {
  if (!startDate) return false;
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return false;
  const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return startDay >= today;
}

/**
 * Map a backend refusal onto a translation key under
 * `reservationsHistory.cart.errors`. Unknown/absent codes fall back to the
 * generic message — a new backend code must never render "undefined".
 */
export function resumeErrorKey(code?: string | null): string {
  switch (code) {
    case "EXPIRED_DATES":
      return "expired";
    case "ALREADY_PAID":
      return "alreadyPaid";
    case "NOT_RESUMABLE":
      return "notResumable";
    case "RATE_UNAVAILABLE":
      return "rateUnavailable";
    default:
      return "generic";
  }
}
