/** The experiences hero card picks priced, then rated experiences, keeping the server order otherwise. */
import { describe, expect, it } from 'vitest';
import type { ExperienceSummary } from '@/services/domain';
import { pickExperienceShowcase } from './showcase';

const exp = (id: string, over: Partial<ExperienceSummary> = {}): ExperienceSummary => ({
  id,
  title: id,
  category: 'Excursions',
  city: 'Marrakech',
  image: `/${id}.jpg`,
  imageAlt: id,
  duration: '4 h',
  durationMinutes: 240,
  groupLabel: 'Groupe',
  fromPrice: 300,
  priceUnit: 'person',
  ...over,
});

describe('pickExperienceShowcase', () => {
  it('puts priced before unpriced, the most rated first, then keeps the server order', () => {
    const list = [
      exp('free', { fromPrice: null, rating: { average: 5, count: 99 } }),
      exp('a'),
      exp('b', { rating: { average: 4.5, count: 3 } }),
      exp('c', { rating: { average: 4.9, count: 12 } }),
      exp('d'),
    ];
    expect(pickExperienceShowcase(list).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });

  it('leaves out experiences without a photo and returns fewer than three when that is all there is', () => {
    expect(pickExperienceShowcase([exp('a', { image: '' }), exp('b')]).map((e) => e.id)).toEqual(['b']);
    expect(pickExperienceShowcase([])).toEqual([]);
  });
});
