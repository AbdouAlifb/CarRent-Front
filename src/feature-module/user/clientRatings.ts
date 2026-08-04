// Matching a client's own reviews to their bookings.
//
// Extracted from reservationsHistory so the rule can be tested directly: the page
// itself pulls in the chat inbox, several modals and page-level SCSS, which is a lot
// of machinery to boot for what is really a lookup.

export interface ClientRating {
  _id?: string;
  carId?: string | { _id?: string };
  [key: string]: any;
}

/**
 * Index a client's ratings by the car they belong to.
 *
 * `carId` arrives populated (`{ _id, name, images }`) from `GET /api/ratings/client`,
 * but tolerate a bare id so the caller does not depend on the populate staying.
 */
export function indexRatingsByCarId(
  ratings: ClientRating[] | null | undefined
): Map<string, ClientRating> {
  const byCarId = new Map<string, ClientRating>();
  if (!Array.isArray(ratings)) return byCarId;

  ratings.forEach((rating) => {
    const raw = (rating as any)?.carId;
    const carId = String(raw?._id ?? raw ?? '');
    // First write wins: a client can only have reviewed a given car once, and if the
    // data ever says otherwise the oldest is the one their booking refers to.
    if (carId && !byCarId.has(carId)) byCarId.set(carId, rating);
  });

  return byCarId;
}

/**
 * Stamp `hasRating` / `userRating` onto vehicle bookings.
 *
 * Activity bookings are left untouched — their rating travels inline on the
 * reservation and is resolved when the list is first set.
 *
 * ⚠️ Matching is on carId. The previous implementation asked
 * `GET /cars/:carId/ratings`, which returns every rating on every car of that car's
 * AGENCY, and then matched on clientId alone — so reviewing one car marked the whole
 * agency's fleet as reviewed. Bookings that were wrongly shown as rated correctly
 * become rateable again under this rule.
 */
export function applyClientRatings<
  T extends { supplyType?: string; car?: { _id?: string } | null }
>(reservations: T[], byCarId: Map<string, ClientRating>): T[] {
  if (byCarId.size === 0) return reservations;

  return reservations.map((reservation) => {
    if (reservation.supplyType === 'activity') return reservation;

    const carId = reservation.car?._id;
    const userRating = carId ? byCarId.get(String(carId)) : undefined;
    if (!userRating) return reservation;

    return { ...reservation, hasRating: true, userRating };
  });
}
