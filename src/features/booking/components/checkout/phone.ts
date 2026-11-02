/**
 * Driver country and international phone (CK-01b, CK-01d, Decision 34): a dial code plus the local digits,
 * posted as one international number. The Moroccan format is checked for +212 only.
 */
import { translate, type PlainKeyOf } from '@/i18n';
import { messages } from '../../i18n';

export interface Country {
  /** French name, as the server stores `country`. */
  name: string;
  dial: string;
}

/**
 * Maroc first: it is the default (CK-01d). Then the main origins of visitors, French-speaking first.
 * The names are values (posted as `country`, Decision 98); the select shows `COUNTRY_LABELS` in the current language.
 */
// i18n-ignore-start: country names as the server stores them
export const COUNTRIES: readonly Country[] = [
  { name: 'Maroc', dial: '+212' },
  { name: 'France', dial: '+33' },
  { name: 'Belgique', dial: '+32' },
  { name: 'Suisse', dial: '+41' },
  { name: 'Canada', dial: '+1' },
  { name: 'Luxembourg', dial: '+352' },
  { name: 'Espagne', dial: '+34' },
  { name: 'Portugal', dial: '+351' },
  { name: 'Italie', dial: '+39' },
  { name: 'Allemagne', dial: '+49' },
  { name: 'Pays-Bas', dial: '+31' },
  { name: 'Royaume-Uni', dial: '+44' },
  { name: 'Irlande', dial: '+353' },
  { name: 'États-Unis', dial: '+1' },
  { name: 'Algérie', dial: '+213' },
  { name: 'Tunisie', dial: '+216' },
  { name: 'Mauritanie', dial: '+222' },
  { name: 'Sénégal', dial: '+221' },
  { name: 'Côte d’Ivoire', dial: '+225' },
  { name: 'Émirats arabes unis', dial: '+971' },
  { name: 'Arabie saoudite', dial: '+966' },
  { name: 'Qatar', dial: '+974' },
  { name: 'Autre pays', dial: '' },
];

export const DEFAULT_COUNTRY = 'Maroc';

/** The displayed name of each country value. */
export const COUNTRY_LABELS: Readonly<Record<string, PlainKeyOf<typeof messages>>> = {
  Maroc: 'country.ma',
  France: 'country.fr',
  Belgique: 'country.be',
  Suisse: 'country.ch',
  Canada: 'country.ca',
  Luxembourg: 'country.lu',
  Espagne: 'country.es',
  Portugal: 'country.pt',
  Italie: 'country.it',
  Allemagne: 'country.de',
  'Pays-Bas': 'country.nl',
  'Royaume-Uni': 'country.gb',
  Irlande: 'country.ie',
  'États-Unis': 'country.us',
  Algérie: 'country.dz',
  Tunisie: 'country.tn',
  Mauritanie: 'country.mr',
  Sénégal: 'country.sn',
  'Côte d’Ivoire': 'country.ci',
  'Émirats arabes unis': 'country.ae',
  'Arabie saoudite': 'country.sa',
  Qatar: 'country.qa',
  'Autre pays': 'country.other',
};
// i18n-ignore-end
export const DEFAULT_DIAL = '+212';

/** Dial codes of the select, unique (+1 serves Canada and the United States). */
export const DIAL_CODES: readonly { value: string; label: string }[] = (() => {
  const by = new Map<string, string[]>();
  for (const c of COUNTRIES) if (c.dial) by.set(c.dial, [...(by.get(c.dial) ?? []), c.name]);
  return [...by.entries()].map(([value, names]) => ({ value, label: `${value} ${names.join(' / ')}` }));
})();

export const dialOf = (country: string): string | undefined =>
  COUNTRIES.find((c) => c.name === country)?.dial || undefined;

const clean = (s: string) => s.replace(/[\s.\-()/]/g, '');

/** «+212 6 12 34 56 78» → { dial: '+212', local: '612345678' } (longest known dial code; else +212). */
export function splitPhone(full: string): { dial: string; local: string } {
  const p = clean(full).replace(/^00/, '+');
  if (!p.startsWith('+')) return { dial: DEFAULT_DIAL, local: p };
  const dial = [...DIAL_CODES]
    .map((d) => d.value)
    .sort((a, b) => b.length - a.length)
    .find((d) => p.startsWith(d));
  return dial ? { dial, local: p.slice(dial.length) } : { dial: DEFAULT_DIAL, local: p };
}

/** The country of a stored phone number (signed-in driver), else Maroc. */
export function countryOfPhone(full: string): string {
  const { dial } = splitPhone(full);
  if (!clean(full).replace(/^00/, '+').startsWith('+')) return DEFAULT_COUNTRY;
  return COUNTRIES.find((c) => c.dial === dial)?.name ?? DEFAULT_COUNTRY;
}

/**
 * The number posted as `phoneNumber`: dial code + local digits, without the national trunk 0
 * (kept for Italy, where it is part of the number). A number typed with its own «+…» / «00…» wins.
 */
export function toInternationalPhone(dial: string, local: string): string {
  const raw = clean(local);
  if (raw.startsWith('+') || raw.startsWith('00')) return `+${raw.replace(/^(\+|00)/, '')}`;
  const digits = dial === '+39' ? raw : raw.replace(/^0/, '');
  return `${dial}${digits}`;
}

const msg = (key: PlainKeyOf<typeof messages>) => translate(messages, key);

/** Validation message in the current language (read when the form validates), or null when the number is acceptable. */
export function phoneError(dial: string, local: string): string | null {
  const raw = clean(local);
  if (!raw) return msg('phone.required');
  if (raw.startsWith('+') || raw.startsWith('00')) {
    return /^(\+|00)\d{8,15}$/.test(raw) ? null : msg('phone.international');
  }
  if (!/^\d+$/.test(raw)) return msg('phone.digits');
  if (dial === '+212') return /^0?[5-7]\d{8}$/.test(raw) ? null : msg('phone.morocco');
  if (!dial) return msg('phone.dial');
  return /^\d{6,14}$/.test(raw) ? null : msg('phone.length');
}
