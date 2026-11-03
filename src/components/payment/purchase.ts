/**
 * The Purchase pixel (Decision 18): once per reservation, when the card is authorised or a zero-fee booking
 * is created; value = server total × 0.10 in MAD; event id = the `X-Meta-Event-Id` sent with the reservation.
 */
import { track } from '@/services/analytics';
import type { Booking } from '@/services/domain';

const sent = new Set<string>();

export const purchaseValue = (totalMad: number): number => Math.round(totalMad * 0.1 * 100) / 100;

/** Returns false when this reservation was already reported. */
export function trackPurchaseOnce(b: Booking): boolean {
  if (sent.has(b.id)) return false;
  sent.add(b.id);
  track(
    'Purchase',
    {
      value: purchaseValue(b.total),
      currency: 'MAD',
      content_ids: [b.vehicleId ?? b.id],
      content_type: 'product',
      num_items: 1,
    },
    b.metaEventId,
  );
  return true;
}
