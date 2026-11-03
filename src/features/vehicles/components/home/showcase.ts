import type { Tone, VehicleSummary } from '@/services/domain';

/** Up to three vehicles for the hero showcase: free delivery first, then tagged ones, then the rest. */
export function pickShowcase(list: VehicleSummary[]): VehicleSummary[] {
  const rank = (v: VehicleSummary) => (v.freeDelivery ? 0 : v.tag ? 1 : 2);
  return [...list].sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}

/** The pill shown on a showcase slide: free delivery (`freeLabel`, translated) wins over the vehicle's own tag. */
export function showcaseBadge(v: VehicleSummary, freeLabel: string): { label: string; tone: Tone } | null {
  if (v.freeDelivery) return { label: freeLabel, tone: 'lime' };
  return v.tag ?? null;
}
