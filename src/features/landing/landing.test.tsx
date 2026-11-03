import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { CAR_CITIES, EXPERIENCE_CITIES, carCityOf, type LandingCity } from './cities';
import { carCitySeo, experienceCitySeo } from './seo';

afterEach(() => {
  setLocale('fr');
  cleanup();
});

describe('landing cities (Decision 109)', () => {
  it('maps backend spellings to their page', () => {
    expect(carCityOf('Marrakech')?.slug).toBe('marrakech');
    expect(carCityOf('Tangier')?.slug).toBe('tanger');
    expect(carCityOf('Tanger')?.slug).toBe('tanger');
    expect(carCityOf('Fès')?.slug).toBe('fes');
    expect(carCityOf('Fes')?.slug).toBe('fes');
    expect(carCityOf('Essaouira')).toBeUndefined();
  });

  it('builds a keyword title, a description and a self canonical per city, in French for crawlers', () => {
    const heads = CAR_CITIES.map((c) => carCitySeo(c));
    expect(heads[0]).toMatchObject({
      title: 'Location de voiture à Marrakech : agences vérifiées, prix total affiché',
      path: '/location-voiture/marrakech',
    });
    expect(heads.find((h) => h.path === '/location-voiture/tanger')?.title).toMatch(/^Location de voiture à Tanger/);
    expect(new Set(heads.map((h) => h.description)).size).toBe(CAR_CITIES.length);
    for (const h of heads) {
      expect(h.description.length).toBeLessThanOrEqual(170);
      expect(h.jsonLd[0]).toMatchObject({ '@type': 'BreadcrumbList' });
    }
    expect(experienceCitySeo(EXPERIENCE_CITIES[0] as LandingCity)).toMatchObject({
      title: 'Activités à Marrakech : excursions et expériences à réserver',
      path: '/activites/marrakech',
    });
  });

  it('keeps the canonical when the language changes', () => {
    setLocale('en');
    const h = carCitySeo(CAR_CITIES.find((c) => c.slug === 'tanger') as LandingCity);
    expect(h.title).toBe('Car rental in Tangier: verified agencies, total price shown');
    expect(h.path).toBe('/location-voiture/tanger');
  });
});

describe('CarCityPage', () => {
  const renderAt = async (url: string) => {
    const { default: CarCityPage } = await import('./pages/CarCityPage');
    const { VehicleSearchProvider } = await import('@/app/state/vehicleSearch');
    const { PreferencesProvider } = await import('@/app/state/preferences');
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PreferencesProvider>
          <VehicleSearchProvider>
            <MemoryRouter initialEntries={[url]}>
              <Routes>
                <Route path="/location-voiture/:citySlug" element={<CarCityPage />} />
              </Routes>
            </MemoryRouter>
          </VehicleSearchProvider>
        </PreferencesProvider>
      </QueryClientProvider>,
    );
  };

  it('renders the H1, the city texts, the questions and links to the other cities', async () => {
    await renderAt('/location-voiture/casablanca');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture à Casablanca');
    expect(screen.getByText(/Mohammed V \(CMN\) se trouve à Nouaceur/)).toBeInTheDocument();
    expect(screen.getByText(/^Combien coûte une location de voiture à Casablanca/)).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /^Location de voiture à / });
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/location-voiture/marrakech',
      '/location-voiture/rabat',
      '/location-voiture/tanger',
      '/location-voiture/fes',
      '/location-voiture/agadir',
    ]);
  });

  it('shows a noindex page for an unknown city', async () => {
    await renderAt('/location-voiture/paris');
    expect(screen.getByText('Page introuvable')).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
