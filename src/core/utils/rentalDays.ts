// rentalDays.ts
//
// SINGLE source of truth for billable rental days on the storefront. Mirrors the
// backend (CarRent-back/utiles/rentalDays.js) EXACTLY so the price the client
// sees always matches what the server charges.
//
// Rule:
//   base  = whole calendar days between start and end (UTC date parts, min 1)
//   extra = +1 day when the return time is >= 2 hours (120 min) after pickup
//   days  = base + extra

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const EXTRA_DAY_GRACE_MINUTES = 120;

function toMinutes(t?: string): number {
  if (!t || typeof t !== "string") return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function computeRentalDays(
  start?: Date | string | number | null,
  end?: Date | string | number | null,
  pickupTime?: string,
  returnTime?: string
): number {
  if (start == null || end == null) return 1;
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return 1;

  const startDay = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
  const endDay = Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate());
  const base = Math.max(1, Math.round((endDay - startDay) / MS_PER_DAY));

  const extra =
    toMinutes(returnTime) - toMinutes(pickupTime) >= EXTRA_DAY_GRACE_MINUTES ? 1 : 0;
  return base + extra;
}
