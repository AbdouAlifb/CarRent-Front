import type { IconName } from '@/design-system';
import type { PartnerLead } from '@/services/domain';

/** Cities an agency can register in (legacy «Devenir partenaire» form): names as the backend stores them. */
// i18n-ignore-start: city names are sent to the server as they are (proper nouns, same in English)
export const PARTNER_CITIES = [
  'Marrakech',
  'Casablanca',
  'Rabat',
  'Agadir',
  'Fès',
  'Tanger',
  'Nador',
  'Kénitra',
  'Essaouira',
  'Dakhla',
  'Tétouan',
  'Salé',
  'Témara',
  'Laâyoune',
  'Oujda',
  'Khénifra',
] as const;
// i18n-ignore-end

/**
 * Agency types the backend accepts (`agencyType` enum `cars|bikes|both`): «Activités» stays hidden until the
 * server takes it (Decision 23); motos are sent as `bikes` by the http layer.
 */
export const PARTNER_TYPES = ['cars', 'motos'] as const satisfies readonly PartnerLead['type'][];

export const MAX_PHONES = 3;

/* Texts are in ./i18n: each item names its keys (`steps.<id>.title`, `steps.<id>.text`…). */

export const STEPS: { id: 'signup' | 'cars' | 'finish'; icon: IconName; stroke: number }[] = [
  { id: 'signup', icon: 'user', stroke: 1.9 },
  { id: 'cars', icon: 'car', stroke: 1.9 },
  { id: 'finish', icon: 'check', stroke: 2.4 },
];

export const REASONS: { id: 'held' | 'choose' | 'handover' | 'price'; icon: IconName }[] = [
  { id: 'held', icon: 'lock' },
  { id: 'choose', icon: 'bolt' },
  { id: 'handover', icon: 'qr' },
  { id: 'price', icon: 'creditCard' },
];

export const FAQ = ['price', 'dispatch', 'charge', 'deposit', 'review'] as const;

/**
 * The hero's sample request is an illustration of what an agency receives. Its agency share is an
 * example figure (the services expose no agency-side amount).
 */
export const SAMPLE_AGENCY_SHARE = 1040;
