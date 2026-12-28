/** Bike price steps (PR-07) and the search's blackout flag (API-VEH-5) in the vehicle mappers. */
import { describe, expect, it } from 'vitest';
import { dailyPrice } from '@/lib/pricing';
import {
  AvailableBikesSchema,
  AvailableCarsSchema,
  brandCase,
  tiersOf,
  toDestinations,
  toVehicleSummary,
  type VehicleRecord,
} from './vehicles';

const bike: VehicleRecord = {
  _id: 'b1',
  brand: { _id: 'x', name: 'Honda' },
  subBrand: { _id: 'y', name: 'Africa Twin', categoryName: 'Trail' },
  city: 'Marrakech',
  gearType: 'manual',
  engineCC: 1084,
  modelYear: 2024,
  pricePerDay: 1150,
  // Unsorted on purpose, with a repeated day count and a step priced 0.
  pricingTiers: [
    { days: 7, pricePerDay: 920 },
    { days: 1, pricePerDay: 1150 },
    { days: 3, pricePerDay: 1035 },
    { days: 3, pricePerDay: 999 },
    { days: 14, pricePerDay: 0 },
  ],
};

describe('bike price steps (PR-07)', () => {
  it('maps every step, sorted, the first of equal day counts kept, a 0 step at the base price', () => {
    expect(tiersOf(bike.pricingTiers, 1150)).toEqual([
      { fromDays: 1, pricePerDay: 1150 },
      { fromDays: 3, pricePerDay: 1035 },
      { fromDays: 7, pricePerDay: 920 },
      { fromDays: 14, pricePerDay: 1150 },
    ]);
    expect(tiersOf(null, 1150)).toEqual([]);
  });

  it('puts the full list on the summary, and the card price follows the server rule', () => {
    const v = toVehicleSummary(bike, '');
    expect(v.tiers?.map((t) => t.fromDays)).toEqual([1, 3, 7, 14]);
    // The first cheaper step stays exposed as before.
    expect(v).toMatchObject({ tierPricePerDay: 1035, tierFromDays: 3 });
    expect([1, 2, 3, 6, 7, 13, 14, 20].map((d) => dailyPrice(v, d))).toEqual([
      1150, 1150, 1035, 1035, 920, 920, 1150, 1150,
    ]);
  });

  it('a car carries no steps', () => {
    const car: VehicleRecord = { _id: 'c1', brand: 'Renault', subBrand: 'Clio', pricePerDay: 299, seats: 5 };
    expect(toVehicleSummary(car, '').tiers).toBeUndefined();
  });
});

describe('search blackout (API-VEH-5)', () => {
  it('reads `blackout: true` from available-cars and bikes/available', () => {
    expect(
      AvailableCarsSchema.parse({ cars: [], totalPages: 0, currentPage: 1, blackout: true, blackoutReason: 'x' })
        .blackout,
    ).toBe(true);
    expect(AvailableBikesSchema.parse({ bikes: [], total: 0, blackout: true }).blackout).toBe(true);
    expect(AvailableCarsSchema.parse({ cars: [] }).blackout).toBeUndefined();
  });
});

describe('destination tiles (home «Partout où vous atterrissez»)', () => {
  const tiles = toDestinations(
    [
      'Casablanca',
      'Fès',
      'Tangier',
      'Casablanca - Aéroport Mohammed V',
      'Agadir - Aéroport',
      'Ouarzazate - Aéroport',
      'Tetouan',
      'Laayoune',
      'Khenifra',
      'Salé',
      'Ifrane',
    ].map((city) => ({ city, count: 3 })),
  );
  const by = (city: string) => tiles.find((t) => t.city === city) ?? expect.unreachable(city);

  it('gives every production city a photo in two widths, whatever the spelling', () => {
    for (const city of ['Casablanca', 'Fès', 'Tangier', 'Tetouan', 'Laayoune', 'Khenifra', 'Salé']) {
      expect(by(city).image, city).toBeTruthy();
      expect(by(city).imageSrcSet, city).toMatch(/ 640w, .+ 1280w$/);
    }
  });

  it('gives each airport its own photo, the generic terminal for one without', () => {
    const casa = by('Casablanca - Aéroport Mohammed V').image;
    const agadir = by('Agadir - Aéroport').image;
    const other = by('Ouarzazate - Aéroport').image;
    expect(new Set([casa, agadir, other, by('Casablanca').image]).size).toBe(4);
    expect(other).toMatch(/airport-marrakech/);
  });

  it('leaves an unknown city on the tinted tile', () => {
    expect(by('Ifrane').image).toBeUndefined();
  });

  it('shows the airport code, an airport row taking its city code', () => {
    expect(tiles.map((t) => t.code)).toEqual([
      'CMN',
      'FEZ',
      'TNG',
      'CMN',
      'AGA',
      'OZZ',
      'TTU',
      'EUN',
      'KHE',
      'SAL',
      'IFR',
    ]);
  });
});

describe('brand casing (Decision 133)', () => {
  it('capitalises a brand an agency typed in lower case', () => {
    expect(brandCase('kia')).toBe('Kia');
    expect(brandCase('hyundai')).toBe('Hyundai');
    expect(brandCase('land rover')).toBe('Land Rover');
    expect(brandCase('mercedes-benz')).toBe('Mercedes-Benz');
    expect(brandCase('bmw')).toBe('BMW');
  });

  it('keeps any other casing as the agency wrote it', () => {
    expect(brandCase('SsangYong')).toBe('SsangYong');
    expect(brandCase('Volkswagen')).toBe('Volkswagen');
    expect(brandCase(' Dacia ')).toBe('Dacia');
  });

  it('cases the brand of a car name, never its model', () => {
    const car = {
      ...bike,
      brand: 'seat',
      subBrand: { _id: 'm', name: 'Ibiza fr', categoryName: 'Sport' },
    } as VehicleRecord;
    expect(toVehicleSummary(car, '').name).toBe('Seat Ibiza fr');
  });
});
