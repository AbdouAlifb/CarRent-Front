/** Pure helpers of the remote contract signing page (agency pack Phase 5). */
import type { SignKey, SignLang } from './i18n';

const TOKEN = /^[a-f0-9]{24}\.[A-Za-z0-9_-]{40,60}$/;

/** The link's token from the URL fragment (`#t=<token>`), '' when there is none or it is malformed. */
export function tokenFromHash(hash: string): string {
  const raw = new URLSearchParams(String(hash || '').replace(/^#/, '')).get('t') ?? '';
  return TOKEN.test(raw) ? raw : '';
}

/** The code as the server reads it: letters and digits, upper case, 4 at most. */
export const cleanCode = (value: string): string => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

/** `yyyy-mm-dd` → `dd/mm/yyyy` ('' when not a day). Rental days are calendar days: no time zone involved. */
export function formatDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** An instant as Morocco reads it: `{date: dd/mm/yyyy, time: HH:mm}`. */
export function moroccoMoment(iso: string | null): { date: string; time: string } {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { date: '', time: '' };
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Casablanca', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return { date: `${p('day')}/${p('month')}/${p('year')}`, time: `${p('hour')}:${p('minute')}` };
}

/** « 1 250 » / « 1 250,50 » (French grouping, Latin digits in every language), without the currency. */
export function amount(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const decimals = cents % 100 ? `,${String(cents % 100).padStart(2, '0')}` : '';
  return `${value < 0 ? '-' : ''}${whole}${decimals}`;
}

/** The catalogue key of a caution type, or null for an unknown one (the server's label is shown). */
export function cautionKey(type: string): SignKey | null {
  return (['none', 'cash', 'cheque', 'traite', 'card_hold'] as const).includes(type as 'none')
    ? (`caution.${type}` as SignKey)
    : null;
}

/** The server writes the fuel level in French: « Vide » and « Plein » are translated, fractions stay. */
export function fuelKey(value: string): SignKey | null {
  // i18n-ignore-start: the server's stored words, matched, never displayed
  if (value === 'Vide') return 'fuel.empty';
  if (value === 'Plein') return 'fuel.full';
  // i18n-ignore-end
  return null;
}

export function idLabelKey(idType: string): SignKey {
  return idType === 'cin' ? 'f.idCin' : idType === 'passport' ? 'f.idPassport' : 'f.id';
}

/** A plate in its written order: a left-to-right mark after each Arabic letter (« 24680-ب-1 »). */
export const ltrPlate = (plate: string): string => (plate ? `‎${plate.replace(/([؀-ۿ])/g, '$1‎')}` : '');

/** The page's starting language: the site's (French or English); Arabic when the phone's first language is Arabic. */
export function initialLang(siteLocale: string, browserLanguages: readonly string[]): SignLang {
  if ((browserLanguages[0] || '').toLowerCase().startsWith('ar')) return 'ar';
  return siteLocale === 'en' ? 'en' : 'fr';
}

/**
 * The error screen of a server code, or null when the page handles it in place. `NOT_FOUND` (the feature switched off
 * on the server) and any 404 read as an invalid link: no « Réessayer » would help.
 */
export function errorScreen(code: string, status?: number): 'invalid' | 'expired' | 'cancelled' | 'closed' | 'locked' | null {
  if (code === 'INVALID_LINK' || code === 'NOT_FOUND' || status === 404) return 'invalid';
  if (code === 'LINK_CLOSED') return 'closed';
  if (code === 'LINK_EXPIRED') return 'expired';
  if (code === 'LINK_CANCELLED') return 'cancelled';
  if (code === 'LINK_LOCKED') return 'locked';
  return null;
}
