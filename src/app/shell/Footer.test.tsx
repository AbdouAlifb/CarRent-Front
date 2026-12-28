import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { PreferencesProvider } from '@/app/state/preferences';
import { VehicleSearchProvider } from '@/app/state/vehicleSearch';
import { ToastProvider } from '@/design-system';
import { Footer } from './Footer';

afterEach(cleanup);

const renderFooter = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter>
            <VehicleSearchProvider>
              <Footer />
            </VehicleSearchProvider>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  );

describe('Footer city links (Decision 132)', () => {
  it('links the car hub and the six main city pages with plain <a href>', () => {
    renderFooter();
    const column = screen.getByRole('heading', { name: 'Location par ville' }).parentElement as HTMLElement;
    const hrefs = within(column)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/location-voiture-maroc',
      '/location-voiture/marrakech',
      '/location-voiture/casablanca',
      '/location-voiture/rabat',
      '/location-voiture/tanger',
      '/location-voiture/fes',
      '/location-voiture/agadir',
    ]);
    expect(within(column).getByRole('link', { name: 'Fès' })).toBeTruthy();
  });
});
