/** The delivery option shows the quoted fee (PR-09); the charged amount comes from `converted` (PR-11). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { PreferencesProvider } from '@/app/state/preferences';
import { setLocale } from '@/i18n';
import { formatCharge, formatMoney } from '@/lib/format';
import { api } from '@/services';
import { qk } from '@/services/queries';
import type { Quote, Vehicle, VehicleSearch } from '@/services/domain';
import { todayCharge } from './charge';
import { TripSection } from './TripSection';

const search: VehicleSearch = {
  city: 'Marrakech',
  kind: 'car',
  start: '2026-12-01',
  end: '2026-12-05',
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};
const address = { name: 'address' as const, onChange: async () => {}, onBlur: async () => {}, ref: () => {} };

async function renderTrip(vehicle: Vehicle, deliveryFee: number | undefined) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // The config (rates, long stay) as the shell has it already: no update after the first render.
  qc.setQueryData(qk.config, await api.config.get());
  await act(async () => {
    render(
      <QueryClientProvider client={qc}>
        <PreferencesProvider>
          <TripSection
            vehicle={vehicle}
            search={search}
            city="Marrakech"
            deliveryFee={deliveryFee}
            onDelivery={() => {}}
            onEditDates={() => {}}
            address={address}
          />
        </PreferencesProvider>
      </QueryClientProvider>,
    );
  });
}

afterEach(() => act(() => setLocale('fr')));

describe('delivery pill (PR-09)', () => {
  it('shows the quoted fee', async () => {
    await renderTrip(await api.vehicles.get('clio'), 150);
    expect(screen.getByText(/^\+150\sMAD$/)).toBeInTheDocument();
    expect(screen.queryByText('Selon l’adresse')).not.toBeInTheDocument();
  });
  it('keeps the neutral label until the delivery quote is known', async () => {
    await renderTrip(await api.vehicles.get('clio'), undefined);
    expect(screen.getByText('Selon l’adresse')).toBeInTheDocument();
  });
  it('a 0 fee reads like the summary line: «Gratuite» under free delivery, else «Incluse»', async () => {
    const clio = await api.vehicles.get('clio');
    await renderTrip({ ...clio, freeDelivery: true }, 0);
    // «Gratuite» on the delivery card; the pickup card keeps its own «Incluse».
    expect(screen.getByText('Gratuite')).toBeInTheDocument();
  });
  it('«Incluse» on both cards when the fee is 0 without free delivery', async () => {
    const clio = await api.vehicles.get('clio');
    await renderTrip({ ...clio, freeDelivery: false }, 0);
    expect(screen.getAllByText('Incluse')).toHaveLength(2);
  });
  it('in English', async () => {
    setLocale('en');
    await renderTrip(await api.vehicles.get('clio'), 150);
    expect(screen.getByText(/^\+150\sMAD$/)).toBeInTheDocument();
  });
});

describe('charged today (PR-11)', () => {
  const quote = { payOnline: 1346 } as Quote;
  const f = (locale: 'fr' | 'en', currency: 'MAD' | 'EUR' | 'USD') => ({
    money: (n: number) => formatMoney(n, currency, { MAD: 1, EUR: 0.092, USD: 0.1 }, locale),
    charge: (n: number, c?: string) => formatCharge(n, c, locale),
  });
  const eur: Quote = { ...quote, converted: { currency: 'EUR', payOnline: 123.83, total: 123.83, fxRate: 0.092 } };

  it('is the converted charge with 2 decimals when the quote has it in the chosen currency', () => {
    expect(todayCharge(eur, 'EUR', f('fr', 'EUR'))).toMatch(/^123,83\s€$/);
    expect(todayCharge(eur, 'EUR', f('en', 'EUR'))).toBe('€123.83');
  });
  it('else the MAD reference in the chosen currency (MAD, estimate, or a quote of the previous currency)', () => {
    expect(todayCharge(quote, 'MAD', f('fr', 'MAD'))).toMatch(/^1\s346\sMAD$/);
    expect(todayCharge(eur, 'USD', f('en', 'USD'))).toBe('$135');
  });
});
