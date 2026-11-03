import { paramsToSearch, resultsUrl, searchToParams } from './paths';
import type { VehicleSearch } from '@/services/domain';

const s: VehicleSearch = {
  city: 'Marrakech – Aéroport',
  kind: 'car',
  start: '2026-11-13',
  end: '2026-11-17',
  pickupTime: '10:00',
  returnTime: '10:30',
  delivery: true,
};

describe('search ⇄ URL', () => {
  it('round-trips a search', () => {
    expect(paramsToSearch(new URLSearchParams(searchToParams(s)))).toEqual(s);
  });
  it('ignores invalid values', () => {
    expect(paramsToSearch(new URLSearchParams('type=boat&startDate=13/11&pickupTime=10h'))).toEqual({});
  });
  it('builds the results URL with the category', () => {
    expect(resultsUrl(s, 'Luxe')).toContain('category=Luxe');
    expect(resultsUrl(s, 'Toutes')).not.toContain('category');
  });
});
