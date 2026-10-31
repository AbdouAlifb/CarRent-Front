import type { VehicleKind } from '@/services/domain';

/** «Marrakech – Aéroport» → «Marrakech» (headings use the city without the pickup point). */
export const cityShort = (city: string): string => city.split(' – ')[0] ?? city;

export const KIND_OPTIONS = [
  { value: 'car', label: 'Voitures' },
  { value: 'moto', label: 'Motos' },
] as const satisfies readonly { value: VehicleKind; label: string }[];

export const kindLabel = (kind: VehicleKind): string => (kind === 'car' ? 'Voitures' : 'Motos');

/** «1 modèle», «14 modèles» */
export const modelsLabel = (n: number): string => `${n} ${n > 1 ? 'modèles' : 'modèle'}`;
