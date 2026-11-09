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
    expect(canHydrate({ ...fresh, search: '?' })).toBe(true);
  });
});
