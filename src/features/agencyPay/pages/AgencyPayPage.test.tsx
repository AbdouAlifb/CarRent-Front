import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreferencesProvider } from '@/app/state/preferences';
import { api } from '@/services';
import { createMockApi } from '@/services/mock/mockApi';
import type { AgencyDemandFigure } from '@/services/domain';
import AgencyPayPage from './AgencyPayPage';

/**
 * Agency pack 10.2 (Phase 10 review blocker): the pay page renders with the demand figure shown and hidden. The view
 * comes from the demo Api (a trial link); the figure is stubbed so both server answers are covered whatever the data
 * source of the test run.
 */
const demo = createMockApi();

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PreferencesProvider>
        <MemoryRouter initialEntries={['/agence/abonnement?t=trial-link']}>
          <Routes>
            <Route path="/agence/abonnement" element={<AgencyPayPage />} />
          </Routes>
        </MemoryRouter>
      </PreferencesProvider>
    </QueryClientProvider>,
  );

const stubDemand = (figure: AgencyDemandFigure) => vi.spyOn(api.agencyPay, 'demand').mockResolvedValue(figure);

beforeEach(() => {
  vi.spyOn(api.agencyPay, 'view').mockImplementation((token) => demo.agencyPay.view(token));
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('AgencyPayPage — demand figure (10.2)', () => {
  it('shows the city figure when the server shows it', async () => {
    stubDemand({ show: true, bucket: 40, city: 'Marrakech', month: '2026-11' });
    renderPage();
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(await screen.findByTestId('agency-pay-demand')).toHaveTextContent('Au moins 40 réservations confirmées à Marrakech le mois dernier');
  });

  it('renders the page without the line when the figure is hidden', async () => {
    const demand = stubDemand({ show: false, city: null, month: '2026-11' });
    renderPage();
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await vi.waitFor(() => expect(demand).toHaveBeenCalledWith('trial-link'));
    expect(screen.queryByTestId('agency-pay-demand')).toBeNull();
  });
});
