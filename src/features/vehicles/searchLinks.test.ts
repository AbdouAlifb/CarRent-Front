/** Links of the vehicle search: canonical until the search is settled, dated after (Decision 133). */
import { describe, expect, it } from 'vitest';
import { resultsUrl, vehicleUrl } from '@/app/paths';
import type { VehicleSearch } from '@/services/domain';
import { searchLinks } from './searchLinks';

const search: VehicleSearch = {
  city: 'Marrakech',
  kind: 'car',
  start: '2027-01-18',
  end: '2027-01-23',
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};

describe('search links before the search is settled (prerendered HTML)', () => {
  const links = searchLinks(search, false);

  it('links a vehicle by its canonical URL, without the build day’s city and dates', () => {
    expect(links.vehicle('abc123')).toBe('/listings/listing-details/abc123');
  });

  it('links a city’s cars to its landing page', () => {
    expect(links.results({ ...search, city: 'Rabat' })).toBe('/location-voiture/rabat');
    expect(links.results({ ...search, city: 'Rabat - Aéroport' })).toBe('/location-voiture/rabat');
  });

  it('links a category of a main city to its city × category page', () => {
    expect(links.results({ ...search, city: 'Rabat' }, 'SUV / 4×4')).toBe('/location-voiture/rabat/suv-4x4');
    expect(links.results({ ...search, city: 'Agadir' }, 'Luxury')).toBe('/location-voiture/agadir/luxe');
  });

  it('falls back to the city page for a category without a page, and to the undated results elsewhere', () => {
    expect(links.results({ ...search, city: 'Rabat' }, 'Van / MPV')).toBe('/location-voiture/rabat');
    expect(links.results({ ...search, city: 'Ouarzazate' })).toBe('/listings/listing-grid?city=Ouarzazate');
    expect(links.results({ ...search, kind: 'moto' })).toBe('/listings/listing-grid?city=Marrakech&type=moto');
  });
});

describe('search links once the search is the visitor’s', () => {
  const links = searchLinks(search, true);

  it('keeps the visitor’s city and dates, as before', () => {
    expect(links.vehicle('abc123')).toBe(vehicleUrl('abc123', search));
    expect(links.results(search, 'SUV / 4×4')).toBe(resultsUrl(search, 'SUV / 4×4'));
  });
});
