import { describe, expect, it } from 'vitest';
import { canHydrate } from './bootMode';

const fresh = { search: '', pageLang: 'fr', locale: 'fr', currency: 'MAD' };

describe('hydrate or render a prerendered page (Decisions 113, 118)', () => {
  it('hydrates a first visit, and an English page for a visitor in English', () => {
    expect(canHydrate(fresh)).toBe(true);
    expect(canHydrate({ ...fresh, pageLang: 'en', locale: 'en' })).toBe(true);
  });

  it('renders on the client in another language or currency', () => {
    expect(canHydrate({ ...fresh, locale: 'en' })).toBe(false);
    expect(canHydrate({ ...fresh, currency: 'EUR' })).toBe(false);
  });

  it('renders on the client when the URL carries what a page reads at its first render', () => {
    // A vehicle page's dates (results links, shared links), an experience page's option and party.
    expect(canHydrate({ ...fresh, search: '?city=Rabat&start=2026-12-01&end=2026-12-06' })).toBe(false);
    expect(canHydrate({ ...fresh, search: '?pack=p2&adults=3' })).toBe(false);
    expect(canHydrate({ ...fresh, search: '?utm_source=google&utm_medium=cpc&gclid=abc&fbclid=x' })).toBe(true);
    // A Google Ads click, a Merchant Center organic result, newsletter and social links still hydrate.
    for (const search of [
      '?gclid=x&gad_source=1&gad_campaignid=123&gbraid=a&wbraid=b',
      '?srsltid=AfmBOo',
      '?mc_cid=1&mc_eid=2&igshid=3&yclid=4&msclkid=5&ttclid=6&li_fat_id=7&_ga=2.1&_gl=1*abc',
    ])
      expect(canHydrate({ ...fresh, search })).toBe(true);
    expect(canHydrate({ ...fresh, search: '?gad_source=1&adults=2' })).toBe(false);
    expect(canHydrate({ ...fresh, search: '?' })).toBe(true);
    // Decision 127: an ad's ?currency= is read at boot into the stored choice; `currency` decides alone.
    expect(canHydrate({ ...fresh, search: '?currency=MAD&utm_source=meta' })).toBe(true);
    expect(canHydrate({ ...fresh, search: '?devise=EUR', currency: 'EUR' })).toBe(false);
  });
});
