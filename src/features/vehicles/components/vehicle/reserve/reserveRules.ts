/**
 * Rules of the vehicle reserve flow (P1), pure so they are unit-tested:
 * - AV-08: on a start day of today, only the slots from the next half hour are offered;
 * - AV-03 / D1g: minimum stay = max(platform minimum, vehicle minimum), compared with the billable days.
 */
import { addDays, parseISO } from 'date-fns';
import { getT, type Translate } from '@/i18n';
import { toISODate } from '@/lib/clock';
import { TIME_SLOTS } from '@/lib/rental';
import { messages } from '../../../i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** First slot still bookable today: the clock rounded up to the half hour (10:00 → 10:00, 10:01 → 10:30). */
export function earliestSlotToday(now: Date): string {
  const t = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export interface SlotOption {
  value: string;
  disabled: boolean;
}

/** The pickup slots of a day; past ones are disabled when the day is today (local clock). */
export function pickupSlots(day: string, now: Date, slots: readonly string[] = TIME_SLOTS): SlotOption[] {
  const isToday = day === toISODate(now);
  const from = isToday ? earliestSlotToday(now) : '00:00';
  return slots.map((value) => ({ value, disabled: value < from }));
}

/** The first open pickup slot of the day, or null when none is left (late in the evening). */
export function firstOpenSlot(day: string, now: Date, slots: readonly string[] = TIME_SLOTS): string | null {
  return pickupSlots(day, now, slots).find((s) => !s.disabled)?.value ?? null;
}

/** True when the pickup time of that day is already past (or not offered any more). */
export function isPastSlot(day: string, time: string, now: Date): boolean {
  return day === toISODate(now) && time < earliestSlotToday(now);
}

/** No slot left today: the stay moves to tomorrow, its length kept (at least one night). */
export function moveToTomorrow(start: string, end: string, now: Date): { start: string; end: string } {
  const tomorrow = toISODate(addDays(now, 1));
  const nights = Math.max(1, Math.round((parseISO(end).getTime() - parseISO(start).getTime()) / 86_400_000));
  return { start: tomorrow, end: toISODate(addDays(parseISO(tomorrow), nights)) };
}

/** `sanitize(x) = finite && ≥ 1 ? floor(x) : 1`, as the legacy platformConfigService. */
const sanitize = (x: number | null | undefined) =>
  typeof x === 'number' && Number.isFinite(x) && x >= 1 ? Math.floor(x) : 1;

/** The minimum stay the server enforces: max(platform, vehicle). */
export const minStayDays = (platformMin?: number | null, vehicleMin?: number | null): number =>
  Math.max(sanitize(platformMin), sanitize(vehicleMin));

/** «Minimum 3 jours : allongez la location.» when the billable days are below the minimum, else null. */
export function minStayMessage(
  days: number,
  min: number,
  t: Translate<typeof messages.catalogues.fr> = getT(messages),
): string | null {
  return days < min ? t('reserve.minStay', { count: min }) : null;
}
