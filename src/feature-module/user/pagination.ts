// Paging for the client reservation history.
//
// Deliberately client-side. The endpoint merges two collections (Reservation +
// ActivityReservation) and sorts them IN MEMORY, because Cosmos rejects an ORDER BY
// on `createdAt` (its index path is excluded — see statsController.getClientReservations).
// A DB-level skip/limit would therefore page each collection independently and produce
// a wrong merged order, so the honest place to page is after the merge.
// See specs/modules/reservations/client-history.md.

export const RESERVATIONS_PER_PAGE = 10;

/** Total pages for a list. Always at least 1, so the UI never shows "page 1 of 0". */
export function pageCount(totalItems: number, perPage = RESERVATIONS_PER_PAGE): number {
  if (totalItems <= 0) return 1;
  return Math.ceil(totalItems / perPage);
}

/** Keep a page number inside the list's bounds. */
export function clampPage(page: number, totalItems: number, perPage = RESERVATIONS_PER_PAGE): number {
  const last = pageCount(totalItems, perPage);
  if (Number.isNaN(page)) return 1;
  // Infinity clamps to the last page, which is what "past the end" should mean.
  return Math.min(Math.max(Math.trunc(page), 1), last);
}

/** The slice of items shown on `page`. Out-of-range pages are clamped, never empty. */
export function pageSlice<T>(items: T[], page: number, perPage = RESERVATIONS_PER_PAGE): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const safePage = clampPage(page, items.length, perPage);
  const start = (safePage - 1) * perPage;
  return items.slice(start, start + perPage);
}

/** `null` renders as an ellipsis. */
export type PageToken = number | null;

/**
 * The page numbers to show, windowed around the current page so a long history does
 * not produce a runaway row of buttons.
 *
 * Always keeps the first and last page reachable, and keeps the visible count stable
 * as the user moves (so the buttons don't jump around under the cursor).
 */
export function pageWindow(current: number, total: number, maxButtons = 7): PageToken[] {
  if (total <= 1) return [1];
  const page = Math.min(Math.max(Math.trunc(current) || 1, 1), total);

  if (total <= maxButtons) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  // Mid-list shows two ellipses, so first + last + 2 gaps are reserved. At either
  // edge one gap disappears and that slot goes back to the numbers — which is what
  // keeps the control the same width on every page.
  const middleSlots = maxButtons - 4;
  const edgeSlots = maxButtons - 3;
  const half = Math.floor(middleSlots / 2);

  let start = page - half;
  let end = page + half;

  if (start <= 2) {
    start = 2;
    end = start + edgeSlots - 1;
  } else if (end >= total - 1) {
    end = total - 1;
    start = end - edgeSlots + 1;
  }

  const tokens: PageToken[] = [1];
  if (start > 2) tokens.push(null);
  for (let p = start; p <= end; p += 1) tokens.push(p);
  if (end < total - 1) tokens.push(null);
  tokens.push(total);

  return tokens;
}
