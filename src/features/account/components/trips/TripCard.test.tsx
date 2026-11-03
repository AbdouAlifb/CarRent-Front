import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PreferencesProvider } from '@/app/state/preferences';
import { VehicleSearchProvider } from '@/app/state/vehicleSearch';
import { setLocale } from '@/i18n';
import type { Trip } from '@/services/domain';
import { TripCard } from './TripCard';

/** An experience trip (TR-09) on Fri 13 Nov 2026. */
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 'e1',
  ref: 'CRD-EX-1',
  kind: 'experience',
  status: 'pending',
  title: 'Vallée de l’Ourika',
  image: '',
  imageLook: 'photo',
  city: 'Marrakech',
  start: '2026-11-13',
  end: '2026-11-13',
  pickupTime: '09:00',
  returnTime: '',
  place: '',
  total: 560,
  payOnline: 560,
  agency: 'Prestataire vérifié',
  canRate: false,
  ...over,
});

function renderCard(t: Trip) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <VehicleSearchProvider>
          <MemoryRouter>
            <TripCard trip={t} onAction={() => {}} onDownload={() => {}} />
          </MemoryRouter>
        </VehicleSearchProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  );
}

const S = '[\\s\\u00a0\\u202f]';

describe('TripCard: what an experience’s card carries (TR-09)', () => {
  afterEach(() => setLocale('fr'));

  it('French: «pré-autorisés» while held, «payés» once charged (in the card’s currency), else the total', () => {
    renderCard(trip({ paymentStatus: 'preauthorised', charged: { amount: 560, currency: 'MAD' } }));
    expect(screen.getByText(new RegExp(`^ven\\. 13 nov\\. · 560${S}MAD pré-autorisés$`))).toBeInTheDocument();
  });

  it('French: paid in euros', () => {
    renderCard(trip({ status: 'confirmed', paymentStatus: 'paid', charged: { amount: 52.4, currency: 'EUR' } }));
    expect(screen.getByText(new RegExp(`^ven\\. 13 nov\\. · 52,40${S}€ payés$`))).toBeInTheDocument();
  });

  it('French: no payment on record → the total, without «payés»', () => {
    renderCard(trip({ status: 'cancelled' }));
    expect(screen.getByText(new RegExp(`^ven\\. 13 nov\\. · 560${S}MAD$`))).toBeInTheDocument();
    expect(screen.queryByText(/payés|pré-autorisés/)).toBeNull();
  });

  it('English: «pre-authorised» and «paid»', () => {
    setLocale('en');
    renderCard(trip({ paymentStatus: 'preauthorised', charged: { amount: 1200, currency: 'MAD' } }));
    expect(screen.getByText(new RegExp(`^Fri 13 Nov · 1,200${S}MAD pre-authorised$`))).toBeInTheDocument();
  });

  it('English: paid in euros', () => {
    setLocale('en');
    renderCard(trip({ status: 'confirmed', paymentStatus: 'paid', charged: { amount: 52.4, currency: 'EUR' } }));
    expect(screen.getByText(/^Fri 13 Nov · €52\.40 paid$/)).toBeInTheDocument();
  });
});
