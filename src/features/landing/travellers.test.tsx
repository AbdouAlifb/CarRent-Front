/**
 * Decision 128: the « Vous venez de France ou d’Europe ? » block states live facts only (price with its « ≈ € »,
 * minimum length, what the configured payment mode charges online, the typical deposit) and leaves out a fact
 * without its data.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PreferencesProvider } from '@/app/state/preferences';
import type { PlatformConfig, VehicleSummary } from '@/services/domain';
import { TravellersBlock } from './components/LandingParts';
import { travellerFacts } from './travellers';

const plain = (s: string | null) => s?.replace(/[\u00a0\u202f]/g, ' ') ?? null;
const car = (pricePerDay: number, deposit: number) => ({ pricePerDay, deposit }) as VehicleSummary;
const config = (over: Partial<PlatformConfig> = {}): PlatformConfig => ({
  paymentMode: 'commission_only',
  activitiesEnabled: true,
  longStay: { weeklyPct: 0, monthlyPct: 0 },
  rates: { MAD: 1, EUR: 0.0907, USD: 0.0971 },
  minRentalDays: 5,
  ...over,
});
const cars = [car(450, 5000), car(320, 4950), car(600, 8000), car(380, 3000)];

afterEach(cleanup);

describe('traveller facts', () => {
  it('cheapest price and median deposit, in MAD and ≈ € at the charge rate', () => {
    const f = travellerFacts(cars, config(), 'fr');
    expect(plain(f.fromMad)).toBe('320 MAD');
    expect(plain(f.fromEur)).toBe('≈ 29 €');
    // Median of 3 000, 4 950, 5 000, 8 000 = 4 975 → 5 000.
    expect(plain(f.depositMad)).toBe('5 000 MAD');
    expect(plain(f.depositEur)).toBe('≈ 454 €');
    expect(f.minDays).toBe(5);
    expect(f.paymentMode).toBe('commission_only');
  });

  it('no EUR rate: MAD only, never an indicative rate', () => {
    const f = travellerFacts(cars, config({ rates: { MAD: 1, EUR: null, USD: null } }), 'fr');
    expect(plain(f.fromMad)).toBe('320 MAD');
    expect(f.fromEur).toBeNull();
    expect(f.depositEur).toBeNull();
  });

  it('no cars, no config: nothing invented', () => {
    expect(travellerFacts(undefined, undefined, 'fr')).toEqual({
      fromMad: null,
      fromEur: null,
      minDays: null,
      paymentMode: null,
      depositMad: null,
      depositEur: null,
    });
    expect(travellerFacts(cars, config({ minRentalDays: 1 }), 'fr').minDays).toBeNull();
  });
});

function show(cfg: PlatformConfig | undefined, list = cars, airport?: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <TravellersBlock city="Marrakech" airport={airport} cars={list} config={cfg} />
      </PreferencesProvider>
    </QueryClientProvider>,
  );
  return plain(document.body.textContent) ?? '';
}

describe('« Vous venez de France ou d’Europe ? »', () => {
  it('commission only: Cardnd’s share online, the rest and the deposit at the agency', () => {
    const text = show(config(), cars, 'Marrakech-Ménara');
    expect(screen.getByRole('heading', { name: 'Vous venez de France ou d’Europe ?' })).toBeInTheDocument();
    expect(text).toContain('Dès 320 MAD par jour, soit ≈ 29 €');
    expect(text).toContain('Location à partir de 5 jours');
    expect(text).toContain('la part Cardnd (frais de service)');
    expect(text).toContain('À l’agence : le reste de la location, puis la caution');
    expect(text).toContain('5 000 MAD en général à Marrakech, soit ≈ 454 €');
    expect(text).toContain('Cardnd n’a pas de comptoir à l’aéroport Marrakech-Ménara');
  });

  it('full payment: the rental online, only the deposit at the agency', () => {
    const text = show(config({ paymentMode: 'full' }));
    expect(text).toContain('le prix de la location, d’abord pré-autorisé');
    expect(text).toContain('À l’agence : la caution.');
    expect(text).not.toContain('part Cardnd');
    expect(text).not.toContain('comptoir');
  });

  it('while the data loads: no price, length or payment claim, only the generic cards', () => {
    const text = show(undefined, []);
    expect(text).not.toContain('Dès');
    expect(text).not.toContain('jours');
    expect(text).not.toContain('En ligne, par carte');
    expect(text).toContain('Fixée par l’agence et affichée sur chaque voiture avant de réserver');
  });
});
