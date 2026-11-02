/**
 * P12 against the local backend: with the interface in English, error messages and the labels the mappers
 * build are English, and the French-valued transmission filter still filters. Skipped unless LOCAL_API_URL is set.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import type { Api } from '../api';
import type { VehicleSearch } from '../domain';
import { CLIENT, LOCAL_API_URL, dayFromToday, makeApi } from './__integration__/setup';

const search: VehicleSearch = {
  city: 'Marrakech',
  kind: 'car',
  start: dayFromToday(21),
  end: dayFromToday(25),
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};

describe.skipIf(!LOCAL_API_URL)('English messages and labels (local backend)', () => {
  let api: Api;
  beforeAll(() => {
    api = makeApi();
  });
  afterEach(() => setLocale('fr'));

  it('refuses a wrong password in English (and in French again after switching back)', async () => {
    setLocale('en');
    await expect(api.auth.login(CLIENT.email, 'wrong-password')).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Incorrect email or password.',
    });
    setLocale('fr');
    await expect(api.auth.login(CLIENT.email, 'wrong-password')).rejects.toMatchObject({
      message: 'E-mail ou mot de passe incorrect.',
    });
  });

  it('builds English labels: city captions, specs, included items; the transmission filter still filters', async () => {
    setLocale('en');
    const cities = await api.cities.vehicles('car');
    expect(cities.find((c) => c.name === 'Marrakech')?.caption).toMatch(/^\d+ vehicles?$/);
    const autos = await api.vehicles.search(search, {
      category: 'Toutes',
      transmission: 'Automatique',
      freeDelivery: false,
      sort: 'price-asc',
    });
    expect(autos.length).toBeGreaterThan(0);
    expect(autos.every((v) => v.transmission === 'Automatic')).toBe(true);
    const v = await api.vehicles.get(autos[0]?.id ?? '');
    expect(v.included.map((i) => i.title)).toContain('Free cancellation');
    expect(v.included.map((i) => i.title)).toContain('24/7 support');
  });
});
