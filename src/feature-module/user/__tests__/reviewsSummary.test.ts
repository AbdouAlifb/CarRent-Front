import {
  RATING_CATEGORIES,
  agencyLine,
  categoryBreakdown,
  filterReviews,
  formatReviewDate,
  formatScore,
  memberSince,
  overallAverage,
  vehicleImagePath,
  vehicleLabel,
} from '../reviewsSummary';
import type { Rating } from '../types';

const rating = (over: Partial<Rating> = {}): Rating =>
  ({
    _id: over._id || 'r1',
    clientId: 'c1',
    carId: { _id: 'car1', name: 'A-12345', images: ['/uploads/a.jpg'] } as any,
    service: 5,
    carCondition: 5,
    valueForMoney: 5,
    carPerformance: 5,
    cleanliness: 5,
    averageRating: 5,
    comment: 'Très bien',
    createdAt: '2026-03-01T10:00:00.000Z',
    ...over,
  } as Rating);

describe('overallAverage', () => {
  it('averages the per-review scores', () => {
    expect(overallAverage([rating({ averageRating: 5 }), rating({ averageRating: 4 })])).toBe(4.5);
  });

  // A client with no reviews must not be told their average is 0 — the card shows a
  // dash instead, which is why this is null rather than 0.
  it('is null with no reviews', () => {
    expect(overallAverage([])).toBeNull();
    expect(overallAverage(null)).toBeNull();
    expect(overallAverage(undefined)).toBeNull();
  });

  it('ignores non-numeric scores instead of counting them as zero', () => {
    const broken = rating({ averageRating: undefined as any });
    expect(overallAverage([rating({ averageRating: 4 }), broken])).toBe(4);
  });
});

describe('categoryBreakdown', () => {
  it('returns every criterion in display order, even with no data', () => {
    const bars = categoryBreakdown([]);
    expect(bars.map(b => b.key)).toEqual(RATING_CATEGORIES.map(c => String(c.key)));
    expect(bars.every(b => b.score === null && b.pct === '0%')).toBe(true);
  });

  it('averages each criterion independently and sizes the bar out of 5', () => {
    const bars = categoryBreakdown([
      rating({ cleanliness: 5, service: 3 }),
      rating({ cleanliness: 4, service: 3 }),
    ]);
    const cleanliness = bars.find(b => b.key === 'cleanliness')!;
    const service = bars.find(b => b.key === 'service')!;

    expect(cleanliness.score).toBe(4.5);
    expect(cleanliness.pct).toBe('90%');
    expect(service.score).toBe(3);
    expect(service.pct).toBe('60%');
  });

  // Older rows predate a criterion being required. Averaging a missing score as 0
  // would show a near-empty bar for something nobody rated badly.
  it('skips a missing criterion rather than scoring it zero', () => {
    const bars = categoryBreakdown([
      rating({ cleanliness: 4 }),
      rating({ cleanliness: undefined as any }),
    ]);
    expect(bars.find(b => b.key === 'cleanliness')!.score).toBe(4);
  });
});

describe('filterReviews', () => {
  const five = rating({ _id: 'a', averageRating: 5, createdAt: '2026-01-01T00:00:00.000Z' });
  const four = rating({ _id: 'b', averageRating: 4, createdAt: '2026-05-01T00:00:00.000Z' });
  const fourish = rating({ _id: 'c', averageRating: 4.4, createdAt: '2026-03-01T00:00:00.000Z' });

  it('keeps everything on "all"', () => {
    expect(filterReviews([five, four], 'all')).toHaveLength(2);
  });

  it('buckets by the ROUNDED score, so 4,4 counts as four stars', () => {
    expect(filterReviews([five, four, fourish], '4').map(r => r._id)).toEqual(['b', 'c']);
    expect(filterReviews([five, four, fourish], '5').map(r => r._id)).toEqual(['a']);
  });

  // "Plus récents" is a sort, not a subset — the chip promises an ordering, and
  // dropping reviews behind it would silently hide the client's own history.
  it('sorts newest first without dropping anything', () => {
    const out = filterReviews([five, four, fourish], 'recent');
    expect(out.map(r => r._id)).toEqual(['b', 'c', 'a']);
  });

  it('never mutates the input array', () => {
    const input = [five, four];
    filterReviews(input, 'recent');
    expect(input.map(r => r._id)).toEqual(['a', 'b']);
  });

  it('survives a null list', () => {
    expect(filterReviews(null, 'all')).toEqual([]);
  });
});

describe('vehicleLabel', () => {
  // Car.name defaults to "Matricule" and holds the PLATE. The old table titled every
  // row with it under a "Car Name" header.
  it('prefers brand + subBrand over the plate', () => {
    const r = rating({ carId: { _id: 'x', name: 'A-12345', brand: 'Dacia', subBrand: 'Duster' } as any });
    expect(vehicleLabel(r)).toBe('Dacia Duster');
  });

  it('falls back to the plate, then to a generic label', () => {
    expect(vehicleLabel(rating())).toBe('A-12345');
    expect(vehicleLabel(rating({ carId: {} as any }))).toBe('Véhicule');
    expect(vehicleLabel(null)).toBe('Véhicule');
  });
});

describe('agencyLine', () => {
  // The display field is `agencyName`; Agency has no `name` field at all.
  it('joins the agency and the city', () => {
    const r = rating({
      carId: { agencyId: { agencyName: 'Atlas Cars' }, city: 'Casablanca' } as any,
    });
    expect(agencyLine(r)).toBe('Atlas Cars · Casablanca');
  });

  it('collapses cleanly when a half is missing or unpopulated', () => {
    expect(agencyLine(rating({ carId: { city: 'Rabat' } as any }))).toBe('Rabat');
    expect(agencyLine(rating({ carId: { agencyId: 'rawObjectId' } as any }))).toBe('');
    expect(agencyLine(null)).toBe('');
  });
});

describe('vehicleImagePath', () => {
  it('returns the first image, or null', () => {
    expect(vehicleImagePath(rating())).toBe('/uploads/a.jpg');
    expect(vehicleImagePath(rating({ carId: { images: [] } as any }))).toBeNull();
    expect(vehicleImagePath(rating({ carId: {} as any }))).toBeNull();
  });
});

describe('formatting', () => {
  it('formats a review date in French', () => {
    expect(formatReviewDate('2026-03-12T00:00:00.000Z')).toMatch(/2026/);
    expect(formatReviewDate(null)).toBe('');
    expect(formatReviewDate('not-a-date')).toBe('');
  });

  it('formats the member-since month', () => {
    expect(memberSince('2026-06-02T00:00:00.000Z')).toMatch(/2026/);
    expect(memberSince(undefined)).toBe('');
  });

  it('uses the French decimal comma and a dash for "no score"', () => {
    expect(formatScore(4.75)).toBe('4,8');
    expect(formatScore(5)).toBe('5,0');
    expect(formatScore(null)).toBe('—');
  });
});
