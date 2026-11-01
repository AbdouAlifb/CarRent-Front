/**
 * Refund tiers shown before booking and cancelling: a port of the old site's `refundPolicyPreview`
 * (LOGIC.md PAY-12), which mirrors `services/cancellationPolicyService.js` of the backend:
 *   lead time ≤ 2 days        → full refund until the pickup
 *   2 < lead time ≤ 4 days    → full refund until 48 h before, then refund minus the service fee
 *   more than 4 days          → full until 48 h, minus the service fee until 24 h, then 50 %
 * The pickup time is read as a UTC wall time, as the backend does (H16: do not «fix»).
 */
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { RefundTier } from '../../domain';

const DAY = 86_400_000;

export function refundTiers(start: string, pickupTime: string, now: Date): RefundTier[] {
  const [y, m, d] = start.split('-').map(Number);
  const [h, mi] = pickupTime.split(':').map(Number);
  const pickup = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  const lead = (pickup - now.getTime()) / DAY;
  // Shown as the wall-clock day and time of the pickup.
  const at = (offsetDays: number) => {
    const wall = new Date(pickup - offsetDays * DAY);
    const local = new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate());
    return `${format(local, 'EEE d MMM', { locale: fr })} à ${pickupTime}`;
  };
  if (lead <= 2) return [{ when: 'Jusqu’au départ', outcome: 'Remboursement intégral', tone: 'lime' }];
  if (lead <= 4)
    return [
      { when: `Jusqu’au ${at(2)}`, outcome: 'Remboursement intégral', tone: 'lime' },
      { when: 'Ensuite', outcome: 'Remboursé hors frais de service', tone: 'warn' },
    ];
  return [
    { when: `Jusqu’au ${at(2)}`, outcome: 'Remboursement intégral', tone: 'lime' },
    { when: `Jusqu’au ${at(1)}`, outcome: 'Remboursé hors frais de service', tone: 'mint' },
    { when: 'Moins de 24 h avant', outcome: '50 % remboursé', tone: 'warn' },
  ];
}
