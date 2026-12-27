import { today } from '@/lib/clock';
import { resolveOpenUntil } from '@/lib/bookingWindow';
import { usePlatformConfig } from '@/services/queries';

/** Last bookable pickup day ('yyyy-MM-dd'): the server's, or today + 45 until it answers. */
export function useBookingOpenUntil(): string {
  const { data } = usePlatformConfig();
  return resolveOpenUntil(data?.bookingOpenUntil, today());
}
