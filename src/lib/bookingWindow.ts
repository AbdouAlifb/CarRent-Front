/**
 * Client booking window (owner rule 2026-12-27): a car or bike pickup at most N days after today
 * (Morocco calendar day, last day inclusive). Only the pickup is capped: a long stay may end after it.
 *
 * The server is the authority: it refuses a booking or a quote past the window (400
 * BOOKING_TOO_FAR_AHEAD) and publishes the last bookable day as `bookingOpenUntil` in
 * GET /api/config/platform, so a visitor's time zone never shifts it. Until that answer is there the
 * site uses today + 45, so a calendar is never open-ended. PURE.
 */
import { addDays, isValid, parseISO } from 'date-fns';
import { toISODate } from '@/lib/clock';

export const DEFAULT_MAX_BOOKING_ADVANCE_DAYS = 45;
export const BOOKING_TOO_FAR_AHEAD = 'BOOKING_TOO_FAR_AHEAD';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The server's `bookingOpenUntil`, or undefined when missing or malformed. */
export function parseOpenUntil(value: unknown): string | undefined {
  return typeof value === 'string' && ISO.test(value) && isValid(parseISO(value)) && toISODate(parseISO(value)) === value
    ? value
    : undefined;
}

/** Last bookable pickup day: the server's answer, else `now` + the default. */
export function resolveOpenUntil(serverValue: string | null | undefined, now: Date): string {
  return parseOpenUntil(serverValue) ?? toISODate(addDays(now, DEFAULT_MAX_BOOKING_ADVANCE_DAYS));
}

/** True when a pickup day ('yyyy-MM-dd') is after the last bookable day. */
export const beyondWindow = (day: string | null | undefined, openUntil: string): boolean =>
  !!day && ISO.test(day) && day > openUntil;

/**
 * A calendar day that cannot be picked because of the window. A later day stays open only as a RETURN:
 * while the return is being chosen (`pickingReturnAfter` = the chosen start) and after that start.
 */
export const blockedByWindow = (day: string, openUntil: string, pickingReturnAfter: string | null): boolean =>
  beyondWindow(day, openUntil) && !(pickingReturnAfter !== null && day > pickingReturnAfter);

/** 'yyyy-MM-dd' → 'dd/MM' for « Réservations ouvertes jusqu'au … ». */
export const shortDay = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
