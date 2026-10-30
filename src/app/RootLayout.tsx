import { ToastProvider } from '@/design-system';
import { AppShell } from './shell/AppShell';
import { ShellProvider } from './shell/ShellContext';
import { ExperienceSearchProvider } from './state/experienceSearch';
import { OverlayProvider } from './state/overlays';
import { PreferencesProvider } from './state/preferences';
import { VehicleSearchProvider } from './state/vehicleSearch';

/** Providers that need the router, around the shell. */
export function RootLayout() {
  return (
    <PreferencesProvider>
      <VehicleSearchProvider>
        <ExperienceSearchProvider>
          <OverlayProvider>
            <ToastProvider>
              <ShellProvider>
                <AppShell />
              </ShellProvider>
            </ToastProvider>
          </OverlayProvider>
        </ExperienceSearchProvider>
      </VehicleSearchProvider>
    </PreferencesProvider>
  );
}
