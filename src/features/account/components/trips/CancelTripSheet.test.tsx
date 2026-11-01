import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Trip } from '@/services/domain';
import { api } from '@/services';
import { CancelTripSheet } from './CancelTripSheet';

/** The demo data source (mock): its confirmed Tucson trip, 40 days ahead. */
async function demoTrip(id: string): Promise<Trip> {
  const trips = await api.bookings.trips();
  const t = trips.find((x) => x.id === id);
  if (!t) throw new Error(`no demo trip ${id}`);
  return t;
}

function renderSheet(trip: Trip, onClose = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <CancelTripSheet trip={trip} onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

describe('CancelTripSheet (vehicle)', () => {
  it('asks the three questions within 48 h of the pickup', async () => {
    const trip = await demoTrip('t-tucson');
    const soon = new Date(Date.now() + 30 * 3600 * 1000);
    const p = (n: number) => String(n).padStart(2, '0');
    renderSheet({
      ...trip,
      status: 'confirmed',
      canCancel: true,
      start: `${soon.getFullYear()}-${p(soon.getMonth() + 1)}-${p(soon.getDate())}`,
      pickupTime: `${p(soon.getHours())}:00`,
    });
    expect(await screen.findByText(/dans moins de (24|48) h/)).toBeInTheDocument();
    expect(screen.getByText('Notre équipe support vous a-t-elle contacté ?')).toBeInTheDocument();
    expect(screen.getByText('Vos plans ont-ils changé ?')).toBeInTheDocument();
  });

  it('shows the server preview, needs a reason, then shows the outcome', async () => {
    const user = userEvent.setup();
    const trip = await demoTrip('t-tucson');
    renderSheet(trip);

    // Preview from the data source (40 days ahead: full refund in the demo policy).
    expect(await screen.findByText(/Vous serez remboursé de/)).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirmer l’annulation' });
    expect(confirm).toBeDisabled();
    // More than 48 h ahead: no questions.
    expect(screen.queryByText(/Notre équipe support vous a-t-elle contacté/)).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Raison de l’annulation/), 'plans_changed');
    await user.type(screen.getByLabelText(/Détails/), 'Vol annulé');
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    expect(await screen.findByText('Réservation annulée')).toBeInTheDocument();
    expect(screen.getByText(/Remboursement de .* en cours de traitement/)).toBeInTheDocument();
    await waitFor(async () => expect((await api.bookings.trips()).some((t) => t.id === trip.id)).toBe(false));
  });
});
