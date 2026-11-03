import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PreferencesProvider } from '@/app/state/preferences';
import { setLocale } from '@/i18n';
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
      <PreferencesProvider>
        <CancelTripSheet trip={trip} onClose={onClose} />
      </PreferencesProvider>
    </QueryClientProvider>,
  );
  return onClose;
}

/** The demo trip, its pickup about 30 h from now (the 48 h questions are asked). */
async function soonTrip(): Promise<Trip> {
  const trip = await demoTrip('t-tucson');
  const soon = new Date(Date.now() + 30 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    ...trip,
    status: 'confirmed',
    canCancel: true,
    start: `${soon.getFullYear()}-${p(soon.getMonth() + 1)}-${p(soon.getDate())}`,
    pickupTime: `${p(soon.getHours())}:00`,
  };
}

// Before the French flow below, which cancels the demo trip.
describe('CancelTripSheet in English', () => {
  afterEach(() => setLocale('fr'));

  it('words the sheet, the preview and the 48 h questions in English', async () => {
    setLocale('en');
    const user = userEvent.setup();
    const trip = await soonTrip();
    renderSheet(trip);
    expect(await screen.findByText(/Your pickup is in less than (24|48) hours/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cancel this booking?' })).toBeInTheDocument();
    expect(screen.getByText('Did our support team contact you?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep my booking' })).toBeInTheDocument();
    const [no] = screen.getAllByRole('button', { name: 'No' });
    if (no) await user.click(no);
    expect(screen.getByLabelText('Tell us more (optional)')).toBeInTheDocument();
    const reason = screen.getByLabelText(/Reason for cancelling/);
    expect(Array.from((reason as HTMLSelectElement).options).map((o) => o.text)).toEqual([
      'Select a reason',
      'I found a cheaper offer',
      'My plans changed',
      'Support didn’t contact me in time',
      'The vehicle doesn’t suit my needs',
      'Other',
    ]);
    // English dates in the summary («Fri 13 Nov»), the refund in the English money format.
    expect(screen.getByText(new RegExp(`${trip.title} · [A-Z][a-z]{2} \\d{1,2} [A-Z][a-z]{2}`))).toBeInTheDocument();
    expect(await screen.findByText(/You will be refunded [\d,.]+ MAD|nothing is taken|no refund applies/)).toBeInTheDocument();
  });
});

describe('CancelTripSheet (vehicle)', () => {
  afterEach(() => setLocale('fr'));

  it('asks the three questions within 48 h of the pickup', async () => {
    renderSheet(await soonTrip());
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
