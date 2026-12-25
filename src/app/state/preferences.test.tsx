/**
 * API-FX-1 and L5 in the preferences: the effective currency (what prices show and the card is charged in) is
 * MAD when the chosen currency's rate is missing, never an indicative rate; the picker keeps the visitor's
 * choice; the old site's `selectedCurrency` carries over at boot.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlatformConfig } from '@/services/domain';
import { bootStorage } from '@/services';
import { qk } from '@/services/queries';
import { PreferencesProvider, usePreferences } from './preferences';

function Probe() {
  const p = usePreferences();
  return (
    <p data-testid="probe">
      {p.currency}|{p.selectedCurrency}|{p.money(1196)}
    </p>
  );
}

const config = (rates: PlatformConfig['rates']): PlatformConfig => ({
  paymentMode: 'full',
  activitiesEnabled: true,
  longStay: { weeklyPct: 0, monthlyPct: 0 },
  rates,
  minRentalDays: 1,
});

function show(rates?: PlatformConfig['rates']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (rates) qc.setQueryData(qk.config, config(rates));
  render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <Probe />
      </PreferencesProvider>
    </QueryClientProvider>,
  );
  return screen.getByTestId('probe').textContent;
}

describe('effective currency', () => {
  beforeEach(() => localStorage.clear());

  it('the chosen currency at its live rate', () => {
    localStorage.setItem('cardnd.currency', '"EUR"');
    expect(show({ MAD: 1, EUR: 0.0915, USD: 0.1 })).toBe('EUR|EUR|109 €');
  });

  it('a missing rate: prices and charge in MAD, the picker keeps the choice', () => {
    localStorage.setItem('cardnd.currency', '"EUR"');
    expect(show({ MAD: 1, EUR: null, USD: 0.1 })).toBe('MAD|EUR|1 196 MAD');
  });

  it('while the rates load: the choice is kept, amounts show in MAD (no indicative rate)', () => {
    localStorage.setItem('cardnd.currency', '"USD"');
    expect(show()).toBe('USD|USD|1 196 MAD');
  });

  it('a junk stored value reads as MAD', () => {
    localStorage.setItem('cardnd.currency', '"GBP"');
    expect(show({ MAD: 1, EUR: 0.0915, USD: 0.1 })).toBe('MAD|MAD|1 196 MAD');
  });

  it('L5: a visitor of the old site keeps the currency chosen there', () => {
    localStorage.setItem('selectedCurrency', 'USD');
    bootStorage();
    expect(show({ MAD: 1, EUR: 0.0915, USD: 0.1 })).toBe('USD|USD|120 $');
  });
});

describe('first visit (Decision 127)', () => {
  const rates = { MAD: 1, EUR: 0.0915, USD: 0.1 };
  // Intl separates with narrow / non-breaking spaces.
  const plain = (s: string | null) => s?.replace(/[\u00a0\u202f]/g, ' ');
  function browserIn(timeZone: string) {
    Object.defineProperty(window.navigator, 'webdriver', { value: false, configurable: true });
    const real = Intl.DateTimeFormat.prototype.resolvedOptions;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...real.call(this), timeZone };
    });
  }
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'webdriver', { value: true, configurable: true });
    window.history.replaceState(null, '', '/');
  });

  it('a browser in France starts in EUR, and nothing is stored until the visitor picks', () => {
    browserIn('Europe/Paris');
    expect(plain(show(rates))).toBe('EUR|EUR|109 €');
    expect(localStorage.getItem('cardnd.currency')).toBeNull();
  });

  it('a browser in Morocco starts in MAD', () => {
    browserIn('Africa/Casablanca');
    expect(plain(show(rates))).toBe('MAD|MAD|1 196 MAD');
  });

  it('a stored choice beats the time zone', () => {
    browserIn('Europe/Paris');
    localStorage.setItem('cardnd.currency', '"MAD"');
    expect(plain(show(rates))).toBe('MAD|MAD|1 196 MAD');
  });

  it('?currency=EUR on the landing URL is stored as the choice, over an earlier one', () => {
    localStorage.setItem('cardnd.currency', '"MAD"');
    window.history.replaceState(null, '', '/?utm_source=meta&currency=EUR');
    bootStorage();
    expect(localStorage.getItem('cardnd.currency')).toBe('"EUR"');
    expect(plain(show(rates))).toBe('EUR|EUR|109 €');
  });

  it('an unknown ?currency= changes nothing', () => {
    localStorage.setItem('cardnd.currency', '"USD"');
    window.history.replaceState(null, '', '/?currency=GBP');
    bootStorage();
    expect(plain(show(rates))).toBe('USD|USD|120 $');
  });
});
