import { describe, expect, it } from 'vitest';
import { cityShort, listedCity } from './labels';

describe('the city a vehicle page names (Decision 118)', () => {
  const agadirCar = { city: 'Agadir', displayCities: ['Marrakech - Aéroport', 'Casablanca - Aéroport Mohammed V'] };

  it('is the visitor’s search city when the car is listed there, accents and case aside', () => {
    expect(listedCity(agadirCar, 'Marrakech - Aéroport')).toBe('Marrakech - Aéroport');
    expect(listedCity(agadirCar, 'marrakech - aeroport')).toBe('marrakech - aeroport');
    expect(listedCity(agadirCar, 'Agadir')).toBe('Agadir');
  });

  it('is the car’s own city otherwise (a direct visit has the default search, Marrakech)', () => {
    expect(listedCity(agadirCar, 'Marrakech')).toBe('Agadir');
    expect(listedCity({ city: 'Rabat', displayCities: [] }, 'Marrakech')).toBe('Rabat');
    expect(listedCity({ city: '', displayCities: [] }, 'Marrakech')).toBe('Marrakech');
  });

  it('drops the pickup point after an en dash or the API’s hyphen', () => {
    expect(cityShort('Marrakech – Aéroport')).toBe('Marrakech');
    expect(cityShort('Casablanca - Aéroport Mohammed V')).toBe('Casablanca');
    expect(cityShort('Beni Mellal')).toBe('Beni Mellal');
  });
});
