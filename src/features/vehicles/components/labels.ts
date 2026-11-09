import { useMemo } from 'react';
import { getT, ns, useT, type Translate } from '@/i18n';
import type { Vehicle, VehicleKind } from '@/services/domain';
import { messages } from '../i18n';

/**
 * «Marrakech – Aéroport» or «Casablanca - Aéroport Mohammed V» (the API's hyphen) → the city (headings use the
 * city without the pickup point).
 */
export const cityShort = (city: string): string => city.split(/\s[–-]\s/)[0] ?? city;

const cityMatchKey = (city: string) => city.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * The city a vehicle page, its reserve sheets and its checkout name (Decision 118): the visitor's search city when
 * the car is listed there (its own city or one of its `displayCities`, accents and case aside), else the car's own
 * city (a direct visit has the default search's Marrakech). The head always names the car's own city.
 */
export function listedCity(vehicle: Pick<Vehicle, 'city' | 'displayCities'>, searchCity: string): string {
  const wanted = cityMatchKey(searchCity);
  const listed = [vehicle.city, ...vehicle.displayCities].some((c) => c && cityMatchKey(c) === wanted);
  return listed || !vehicle.city ? searchCity : vehicle.city;
}

/** «Voitures» / «Motos» in the current language. */
export const kindLabel = (
  kind: VehicleKind,
  tc: Translate<typeof ns.common.catalogues.fr> = getT(ns.common),
): string => (kind === 'car' ? tc('cars') : tc('motos'));

/** The car / bike segmented control options, in the current language. */
export function useKindOptions(): readonly { value: VehicleKind; label: string }[] {
  const tc = useT(ns.common);
  return useMemo(
    () => [
      { value: 'car', label: tc('cars') },
      { value: 'moto', label: tc('motos') },
    ],
    [tc],
  );
}

/** «1 modèle», «14 modèles» (en «1 model», «14 models»). */
export const modelsLabel = (n: number, t: Translate<typeof messages.catalogues.fr> = getT(messages)): string =>
  t('models', { count: n });
