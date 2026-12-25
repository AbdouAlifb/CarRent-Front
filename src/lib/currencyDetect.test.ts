/**
 * Decision 127: the currency a first-time visitor starts in (time zone first, never the language alone; robots MAD)
 * and the `?currency=` / `?devise=` link parameter of the France ads.
 */
import { describe, expect, it } from 'vitest';
import { currencyFromQuery, detectCurrency } from './currencyDetect';

const chrome =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('first-visit currency', () => {
  it('a visitor in France, Belgium, Spain, Germany or the French overseas departments: EUR', () => {
    for (const timeZone of [
      'Europe/Paris',
      'Europe/Brussels',
      'Europe/Madrid',
      'Europe/Berlin',
      'Indian/Reunion',
      'America/Martinique',
    ])
      expect(detectCurrency({ timeZone, languages: ['fr-FR'], userAgent: chrome }), timeZone).toBe('EUR');
  });

  it('a visitor in Morocco: MAD, even with a French-from-France browser', () => {
    expect(detectCurrency({ timeZone: 'Africa/Casablanca', languages: ['fr-FR', 'fr'], userAgent: chrome })).toBe(
      'MAD',
    );
    expect(detectCurrency({ timeZone: 'Africa/El_Aaiun', languages: ['fr-FR'], userAgent: chrome })).toBe('MAD');
  });

  it('a visitor in the United States: USD', () => {
    for (const timeZone of [
      'America/New_York',
      'America/Los_Angeles',
      'America/Indiana/Indianapolis',
      'Pacific/Honolulu',
    ])
      expect(detectCurrency({ timeZone, languages: ['en-US'], userAgent: chrome }), timeZone).toBe('USD');
  });

  it('anywhere else (UK, Switzerland, Canada, Gulf, UTC): MAD', () => {
    for (const timeZone of ['Europe/London', 'Europe/Zurich', 'America/Montreal', 'Asia/Dubai', 'UTC'])
      expect(detectCurrency({ timeZone, languages: ['fr-FR'], userAgent: chrome }), timeZone).toBe('MAD');
  });

  it('no time zone reported: the language region decides', () => {
    expect(detectCurrency({ timeZone: null, languages: ['fr-FR'], userAgent: chrome })).toBe('EUR');
    expect(detectCurrency({ timeZone: null, languages: ['en-US'], userAgent: chrome })).toBe('USD');
    expect(detectCurrency({ timeZone: null, languages: ['fr'], userAgent: chrome })).toBe('MAD');
    expect(detectCurrency({ timeZone: null, languages: ['ar-MA'], userAgent: chrome })).toBe('MAD');
    expect(detectCurrency({})).toBe('MAD');
  });

  it('robots and automated browsers: MAD (the indexed, prerendered and tested page)', () => {
    const paris = { timeZone: 'Europe/Paris', languages: ['fr-FR'] };
    expect(detectCurrency({ ...paris, userAgent: chrome, webdriver: true })).toBe('MAD');
    for (const userAgent of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0)',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36',
      'Mozilla/5.0 (Linux; Android 11) Chrome/131.0 Mobile Safari/537.36 Chrome-Lighthouse',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    ])
      expect(detectCurrency({ ...paris, userAgent }), userAgent).toBe('MAD');
  });
});

describe('currency named by a link', () => {
  it('reads ?currency= or ?devise=, case and spaces aside', () => {
    expect(currencyFromQuery('?currency=EUR')).toBe('EUR');
    expect(currencyFromQuery('?utm_source=meta&currency=eur&fbclid=x')).toBe('EUR');
    expect(currencyFromQuery('?devise=usd')).toBe('USD');
    expect(currencyFromQuery('?currency=%20MAD%20')).toBe('MAD');
  });

  it('ignores an absent or unknown currency', () => {
    expect(currencyFromQuery('')).toBeNull();
    expect(currencyFromQuery('?utm_source=meta')).toBeNull();
    expect(currencyFromQuery('?currency=GBP')).toBeNull();
    expect(currencyFromQuery('?currency=')).toBeNull();
  });
});
