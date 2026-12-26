import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PreferencesProvider } from '@/app/state/preferences';
import { VehicleSearchProvider } from '@/app/state/vehicleSearch';
import { ToastProvider } from '@/design-system';
import type { VehicleSummary } from '@/services/domain';
import { VEHICLES } from '@/services/mock/fixtures';
import styles from './VehicleCard.module.css';
import { VehicleCard } from './VehicleCard';

function metaLine(v: VehicleSummary) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter>
            <VehicleSearchProvider>
              <VehicleCard vehicle={v} />
            </VehicleSearchProvider>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  );
  return container.querySelector(`.${styles.meta}`)?.textContent;
}

describe('VehicleCard details line', () => {
  const base = VEHICLES[0] as VehicleSummary;

  it('joins category, gearbox and fuel', () => {
    expect(metaLine(base)).toBe(`${base.category} · ${base.transmission} · ${base.fuel}`);
  });

  it('starts with the gearbox when the vehicle has no category (live data)', () => {
    expect(metaLine({ ...base, category: '' })).toBe(`${base.transmission} · ${base.fuel}`);
  });
});
