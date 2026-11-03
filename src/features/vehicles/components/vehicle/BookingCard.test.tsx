/** The booking card: every bike price step (PR-07) and the long-stay meter only when the platform offers one (PR-04). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { OverlayProvider } from '@/app/state/overlays';
import { PreferencesProvider } from '@/app/state/preferences';
import { setLocale } from '@/i18n';
import { api } from '@/services';
import { qk } from '@/services/queries';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { BookingCard } from './BookingCard';
import { longStayOffered } from './longStay';

const search: VehicleSearch = {
  city: 'Marrakech',
  kind: 'moto',
  start: '2026-12-01',
  end: '2026-12-05',
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};

async function renderCard(vehicle: Vehicle, showLongStay: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // The config (rates, long stay) as the shell has it already: no update after the first render.
  qc.setQueryData(qk.config, await api.config.get());
  await act(async () => {
    render(
      <QueryClientProvider client={qc}>
        <PreferencesProvider>
          <OverlayProvider>
            <BookingCard
              vehicle={vehicle}
              search={search}
              apply={() => {}}
              quote={undefined}
              conflict={undefined}
              pendingStart={null}
              onPendingStart={() => {}}
              onBook={() => {}}
              showLongStay={showLongStay}
            />
          </OverlayProvider>
        </PreferencesProvider>
      </QueryClientProvider>,
    );
  });
}

afterEach(() => act(() => setLocale('fr')));

describe('long-stay meter (PR-04, Decision 11)', () => {
  it('is offered only when the config is known and a percentage is above 0', () => {
    expect(longStayOffered({ weeklyPct: 10, monthlyPct: 20 })).toBe(true);
    expect(longStayOffered({ weeklyPct: 0, monthlyPct: 20 })).toBe(true);
    expect(longStayOffered({ weeklyPct: 0, monthlyPct: 0 })).toBe(false);
    expect(longStayOffered(undefined)).toBe(false);
  });
  it('the card hides it when not offered', async () => {
    const tmax = await api.vehicles.get('tmax');
    await renderCard(tmax, false);
    expect(screen.queryByText('Remise longue durée')).not.toBeInTheDocument();
  });
  it('and shows it otherwise', async () => {
    const tmax = await api.vehicles.get('tmax');
    await renderCard(tmax, true);
    expect(screen.getByText('Remise longue durée')).toBeInTheDocument();
  });
});

describe('bike price steps on the card (PR-07)', () => {
  const steps: Partial<Vehicle> = {
    pricePerDay: 920,
    tiers: [
      { fromDays: 1, pricePerDay: 920 },
      { fromDays: 3, pricePerDay: 805 },
      { fromDays: 7, pricePerDay: 700 },
    ],
  };
  it('one «Dès N jours : X / jour» line per step', async () => {
    const tmax = await api.vehicles.get('tmax');
    await renderCard({ ...tmax, ...steps }, true);
    expect(screen.getByText(/Dès 3 jours : 805\sMAD \/ jour/)).toBeInTheDocument();
    expect(screen.getByText(/Dès 7 jours : 700\sMAD \/ jour/)).toBeInTheDocument();
    expect(screen.queryByText(/Dès 1 jour/)).not.toBeInTheDocument();
  });
  it('in English too', async () => {
    setLocale('en');
    const tmax = await api.vehicles.get('tmax');
    await renderCard({ ...tmax, ...steps }, true);
    expect(screen.getByText(/From 3 days: 805\sMAD \/ day/)).toBeInTheDocument();
    expect(screen.getByText(/From 7 days: 700\sMAD \/ day/)).toBeInTheDocument();
  });
  it('a demo bike keeps its single step from 2 days', async () => {
    const tmax = await api.vehicles.get('tmax');
    await renderCard(tmax, true);
    expect(screen.getByText(/Dès 2 jours : 805\sMAD \/ jour/)).toBeInTheDocument();
  });
});
