/**
 * The currency a first-time visitor starts in, before they pick one (the picker's choice, stored under
 * `cardnd.currency`, always wins). Mirrors the mobile app's `detectCurrencyFromLocale`: eurozone → EUR,
 * United States → USD, anything else → MAD.
 *
 * The signal is the browser's time zone, not its language: a French-language browser is just as common in Morocco
 * as in France, so `fr-FR` alone must not switch a Moroccan visitor to euros. A Moroccan time zone is always MAD.
 * The language region is only read when the browser reports no time zone at all.
 *
 * Robots and automated browsers (Googlebot, Lighthouse, the prerender, e2e runs) always get MAD: the indexed and
 * tested page is the MAD one, whatever the crawler's own time zone.
 */
import { coerceCurrency, type Currency } from '@/services/domain';

const MAD_ZONES = new Set(['Africa/Casablanca', 'Africa/El_Aaiun']);

/** Time zones of countries and territories that use the euro. */
const EUR_ZONES = new Set([
  'Europe/Paris',
  'Europe/Monaco',
  'Europe/Brussels',
  'Europe/Luxembourg',
  'Europe/Amsterdam',
  'Europe/Berlin',
  'Europe/Busingen',
  'Europe/Vienna',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Vatican',
  'Europe/San_Marino',
  'Europe/Malta',
  'Europe/Lisbon',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Mariehamn',
  'Europe/Tallinn',
  'Europe/Riga',
  'Europe/Vilnius',
  'Europe/Athens',
  'Europe/Bratislava',
  'Europe/Ljubljana',
  'Europe/Zagreb',
  'Europe/Andorra',
  'Europe/Nicosia',
  'Asia/Nicosia',
  'Asia/Famagusta',
  'Europe/Podgorica',
  'Europe/Pristina',
  'Atlantic/Madeira',
  'Atlantic/Azores',
  'Atlantic/Canary',
  'Africa/Ceuta',
  'Indian/Reunion',
  'Indian/Mayotte',
  'America/Martinique',
  'America/Guadeloupe',
  'America/Cayenne',
  'America/St_Barthelemy',
  'America/Marigot',
  'America/Miquelon',
]);

const USD_ZONES = new Set([
  'America/New_York',
  'America/Detroit',
  'America/Chicago',
  'America/Menominee',
  'America/Denver',
  'America/Boise',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'America/Juneau',
  'America/Sitka',
  'America/Metlakatla',
  'America/Yakutat',
  'America/Nome',
  'America/Adak',
  'Pacific/Honolulu',
  'America/Puerto_Rico',
  'US/Eastern',
  'US/Central',
  'US/Mountain',
  'US/Pacific',
  'US/Alaska',
  'US/Hawaii',
  'US/Arizona',
]);
const USD_ZONE_PREFIXES = ['America/Indiana/', 'America/Kentucky/', 'America/North_Dakota/'];

/** Language regions (`fr-FR` → `FR`) of eurozone countries, only read when no time zone is known. */
const EUR_REGIONS = new Set([
  'DE',
  'FR',
  'ES',
  'IT',
  'PT',
  'NL',
  'BE',
  'AT',
  'FI',
  'GR',
  'IE',
  'LU',
  'SK',
  'SI',
  'EE',
  'LV',
  'LT',
  'MT',
  'CY',
  'HR',
  'MC',
  'SM',
  'VA',
  'AD',
]);

const ROBOT = /bot\b|bot\/|crawl|spider|slurp|lighthouse|headlesschrome|inspectiontool|prerender|facebookexternalhit/i;

export interface BrowserSignals {
  /** `Intl.DateTimeFormat().resolvedOptions().timeZone`. */
  timeZone?: string | null;
  /** `navigator.languages`. */
  languages?: readonly string[] | null;
  userAgent?: string | null;
  /** `navigator.webdriver`: true in Playwright, Puppeteer and Selenium. */
  webdriver?: boolean | null;
}

export function detectCurrency({ timeZone, languages, userAgent, webdriver }: BrowserSignals): Currency {
  if (webdriver || (userAgent && ROBOT.test(userAgent))) return 'MAD';
  if (timeZone) {
    if (MAD_ZONES.has(timeZone)) return 'MAD';
    if (EUR_ZONES.has(timeZone)) return 'EUR';
    if (USD_ZONES.has(timeZone) || USD_ZONE_PREFIXES.some((p) => timeZone.startsWith(p))) return 'USD';
    return 'MAD';
  }
  const region = languages?.[0]?.split(/[-_]/)[1]?.toUpperCase();
  if (region === 'US') return 'USD';
  if (region && EUR_REGIONS.has(region)) return 'EUR';
  return 'MAD';
}

/**
 * This browser's signals; MAD-safe outside a browser. The prerender's server render has no `window` but Node 21+
 * has a `navigator`, whose time zone is the build machine's: it must never reach the HTML.
 */
export function browserSignals(): BrowserSignals {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return { webdriver: true };
  let timeZone: string | null = null;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    /* no Intl time zone: fall back on the language */
  }
  return {
    timeZone,
    languages: navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [],
    userAgent: navigator.userAgent,
    webdriver: navigator.webdriver,
  };
}

/** Query parameters an ad or a shared link can set the currency with: `?currency=EUR` (or `?devise=EUR`). */
export const CURRENCY_PARAMS = ['currency', 'devise'] as const;

/** The currency a link asks for, or null (absent, or not one of MAD, EUR, USD). */
export function currencyFromQuery(search: string): Currency | null {
  const params = new URLSearchParams(search);
  for (const name of CURRENCY_PARAMS) {
    const raw = params.get(name)?.trim().toUpperCase();
    if (raw && coerceCurrency(raw) === raw) return raw as Currency;
  }
  return null;
}
