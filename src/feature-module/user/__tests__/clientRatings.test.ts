import { applyClientRatings, indexRatingsByCarId } from '../clientRatings';

const rating = (carId: any, extra: Record<string, any> = {}) => ({
  _id: `r-${JSON.stringify(carId)}`,
  carId,
  service: 5,
  comment: 'Très bien',
  ...extra,
});

describe('indexRatingsByCarId', () => {
  it('indexes a populated carId', () => {
    const r = rating({ _id: 'car-1', name: 'Clio', images: [] });
    expect(indexRatingsByCarId([r]).get('car-1')).toBe(r);
  });

  it('indexes a bare carId', () => {
    const r = rating('car-2');
    expect(indexRatingsByCarId([r]).get('car-2')).toBe(r);
  });

  it('survives a missing or malformed payload', () => {
    expect(indexRatingsByCarId(undefined).size).toBe(0);
    expect(indexRatingsByCarId(null).size).toBe(0);
    expect(indexRatingsByCarId([] as any).size).toBe(0);
    expect(indexRatingsByCarId([{ _id: 'orphan' } as any]).size).toBe(0);
  });

  it('keeps the first rating when a car somehow has two', () => {
    const first = rating('car-3', { comment: 'first' });
    const second = rating('car-3', { comment: 'second' });
    expect(indexRatingsByCarId([first, second]).get('car-3')).toBe(first);
  });
});

describe('applyClientRatings', () => {
  const bookings = [
    { _id: 'res-1', supplyType: 'car', car: { _id: 'car-1' } },
    { _id: 'res-2', supplyType: 'car', car: { _id: 'car-2' } },
    { _id: 'res-3', supplyType: 'activity', activity: { _id: 'act-1' } },
  ] as any[];

  it('stamps only the booking whose car was actually rated', () => {
    const mine = rating({ _id: 'car-1' });
    const result = applyClientRatings(bookings, indexRatingsByCarId([mine]));

    expect(result[0]).toMatchObject({ hasRating: true, userRating: mine });
    // The regression this guards: `GET /cars/:carId/ratings` returns every rating of
    // the car's whole AGENCY and the old code matched on clientId alone, so rating
    // one car marked every car of that agency as rated.
    expect(result[1]).not.toHaveProperty('hasRating');
  });

  it('never touches activity bookings', () => {
    // Their rating travels inline on the reservation and is resolved earlier.
    const result = applyClientRatings(bookings, indexRatingsByCarId([rating({ _id: 'act-1' })]));
    expect(result[2]).toBe(bookings[2]);
  });

  it('returns the input untouched when the client has no ratings', () => {
    const result = applyClientRatings(bookings, indexRatingsByCarId([]));
    expect(result).toBe(bookings);
  });

  it('does not mutate the bookings it was given', () => {
    applyClientRatings(bookings, indexRatingsByCarId([rating({ _id: 'car-1' })]));
    expect(bookings[0]).not.toHaveProperty('hasRating');
  });

  it('tolerates a booking with no car', () => {
    const orphan = [{ _id: 'res-9', supplyType: 'car' }] as any[];
    expect(() => applyClientRatings(orphan, indexRatingsByCarId([rating('car-1')]))).not.toThrow();
  });
});
