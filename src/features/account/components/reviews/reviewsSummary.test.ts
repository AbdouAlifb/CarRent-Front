import { formatFixed } from '@/lib/format';
import type { Review } from '@/services/domain';
import { api } from '@/services';
import { categoryBreakdown, filterReviews, formatScore, overallAverage } from './reviewsSummary';

const review = (id: string, average: number, createdAt: string, scores: Review['scores'] = {}): Review => ({
  id,
  title: 'Renault Clio',
  image: '',
  agencyLine: '',
  createdAt,
  average,
  scores,
  comment: '',
});

describe('«Mes avis» summary', () => {
  const list = [
    review('a', 5, '2026-09-01T10:00:00Z', { service: 5, cleanliness: 5 }),
    review('b', 4.2, '2026-10-01T10:00:00Z', { service: 4 }),
    review('c', 3.6, '2026-08-01T10:00:00Z'),
  ];

  it('averages what the client gave; a dash without reviews', () => {
    expect(overallAverage(list)).toBeCloseTo(4.27, 2);
    const fr = (n: number, d: number) => formatFixed(n, d, 'fr');
    expect(formatScore(overallAverage([]), fr)).toBe('—');
    expect(formatScore(4.266, fr)).toBe('4,3');
    expect(formatScore(4.266, (n, d) => formatFixed(n, d, 'en'))).toBe('4.3');
  });

  it('skips missing criteria instead of counting them as 0', () => {
    const b = categoryBreakdown(list);
    expect(b.find((c) => c.key === 'service')).toMatchObject({ score: 4.5, pct: 90 });
    expect(b.find((c) => c.key === 'cleanliness')).toMatchObject({ score: 5, pct: 100 });
    expect(b.find((c) => c.key === 'carPerformance')).toMatchObject({ score: null, pct: 0 });
  });

  it('filters by rounded stars and sorts by date', () => {
    expect(filterReviews(list, '5').map((r) => r.id)).toEqual(['a']);
    expect(filterReviews(list, '4').map((r) => r.id)).toEqual(['b', 'c']);
    expect(filterReviews(list, 'recent').map((r) => r.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('results paging (demo data source)', () => {
  it('pages the search and stops at the last page', async () => {
    const search = {
      city: 'Marrakech',
      kind: 'car' as const,
      start: '2026-11-13',
      end: '2026-11-17',
      pickupTime: '10:00',
      returnTime: '10:00',
      delivery: false,
    };
    const filters = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;
    const all = await api.vehicles.search(search, filters);
    const first = await api.results.page(search, filters, 1);
    expect(first.page).toBe(1);
    expect(first.items.map((v) => v.id)).toEqual(all.slice(0, first.items.length).map((v) => v.id));
    const pages = [first];
    while (pages.length < first.totalPages) pages.push(await api.results.page(search, filters, pages.length + 1));
    expect(pages.flatMap((p) => p.items).map((v) => v.id)).toEqual(all.map((v) => v.id));
  });
});
