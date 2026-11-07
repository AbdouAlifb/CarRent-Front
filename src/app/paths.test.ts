import { cityResultsUrl, paths, paramsToSearch, resultsUrl, searchToParams } from './paths';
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
  it('builds dateless results links of a city for the landing pages (Decision 114)', () => {
    expect(cityResultsUrl('Marrakech')).toBe('/listings/listing-grid?city=Marrakech&type=car');
    expect(cityResultsUrl('Fes', { transmission: 'auto' })).toBe(
      '/listings/listing-grid?city=Fes&type=car&transmission=auto',
    );
    expect(cityResultsUrl('Tangier', { categorySlug: 'suv-4x4' })).toBe(
      '/listings/listing-grid/suv-4x4?city=Tangier&type=car',
    );
    // The results page reads them back as a partial search: the visitor's dates stay.
    expect(paramsToSearch(new URLSearchParams('city=Fes&type=car&transmission=auto'))).toEqual({
      city: 'Fes',
      kind: 'car',
    });
  });
  it('has the hub, airport and category URLs (Decision 114)', () => {
    expect(paths.carHub).toBe('/location-voiture-maroc');
    expect(paths.carHubEn).toBe('/en/car-rental/morocco');
    expect(paths.carCityPage('marrakech', 'aeroport-menara')).toBe('/location-voiture/marrakech/aeroport-menara');
    expect(paths.carCityPageEn('fez', 'airport')).toBe('/en/car-rental/fez/airport');
  });
});
