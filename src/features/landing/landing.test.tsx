import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { PreferencesProvider } from '@/app/state/preferences';
import { VehicleSearchProvider } from '@/app/state/vehicleSearch';
import { EnglishPages } from '@/app/EnglishPages';
import { getLocale, setLocale } from '@/i18n';
import CarCityPage, { EnglishCarCityPage } from './pages/CarCityPage';
import { CAR_CITIES, EXPERIENCE_CITIES, carCityOf, frenchPathOf, type LandingCity } from './cities';
import { carCitySeo, experienceCitySeo } from './seo';

afterEach(() => {
  setLocale('fr');
  cleanup();
});

describe('landing cities (Decision 110)', () => {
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

  it('gives each page an English URL with its English slug, and both versions for hreflang (Decision 112)', () => {
    const tanger = CAR_CITIES.find((c) => c.slug === 'tanger') as LandingCity;
    expect(carCitySeo(tanger)).toMatchObject({
      path: '/location-voiture/tanger',
      alternates: { fr: '/location-voiture/tanger', en: '/en/car-rental/tangier' },
    });
    expect(carCitySeo(tanger, undefined, 'en').path).toBe('/en/car-rental/tangier');
    expect(CAR_CITIES.map((c) => c.en)).toEqual(['marrakech', 'casablanca', 'rabat', 'tangier', 'fez', 'agadir']);
    expect(experienceCitySeo(EXPERIENCE_CITIES[0] as LandingCity, undefined, 'en')).toMatchObject({
      path: '/en/experiences/marrakech',
      alternates: { fr: '/activites/marrakech', en: '/en/experiences/marrakech' },
    });
    expect(frenchPathOf('/en/car-rental/fez')).toBe('/location-voiture/fes');
    expect(frenchPathOf('/en/experiences/marrakech')).toBe('/activites/marrakech');
    expect(frenchPathOf('/en/car-rental/tanger')).toBeUndefined();
    expect(frenchPathOf('/location-voiture/fes')).toBeUndefined();
  });
});

describe('CarCityPage', () => {
  const renderAt = (url: string) => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PreferencesProvider>
          <VehicleSearchProvider>
            <MemoryRouter initialEntries={[url]}>
              <Routes>
                <Route path="/location-voiture/:citySlug" element={<CarCityPage />} />
                <Route element={<EnglishPages />}>
                  <Route path="/en/car-rental/:citySlug" element={<EnglishCarCityPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </VehicleSearchProvider>
        </PreferencesProvider>
      </QueryClientProvider>,
    );
  };

  it('renders the H1, the city texts, the questions and links to the other cities', async () => {
    renderAt('/location-voiture/casablanca');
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

  const hreflang = () =>
    Array.from(document.head.querySelectorAll('link[rel="alternate"]')).map(
      (l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href')}`,
    );

  it('carries reciprocal hreflang on the French page', () => {
    renderAt('/location-voiture/tanger');
    expect(hreflang()).toEqual([
      'fr https://cardnd.com/location-voiture/tanger',
      'en https://cardnd.com/en/car-rental/tangier',
      'x-default https://cardnd.com/location-voiture/tanger',
    ]);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://cardnd.com/location-voiture/tanger',
    );
  });

  it('renders the English URL in English without storing the language, with English links (Decision 112)', () => {
    window.localStorage.setItem('cardnd.lang', '"fr"');
    renderAt('/en/car-rental/tangier');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Car rental in Tangier');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://cardnd.com/en/car-rental/tangier',
    );
    expect(hreflang()).toEqual([
      'fr https://cardnd.com/location-voiture/tanger',
      'en https://cardnd.com/en/car-rental/tangier',
      'x-default https://cardnd.com/location-voiture/tanger',
    ]);
    const links = screen.getAllByRole('link', { name: /^Car rental in / });
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/en/car-rental/marrakech',
      '/en/car-rental/casablanca',
      '/en/car-rental/rabat',
      '/en/car-rental/fez',
      '/en/car-rental/agadir',
    ]);
    expect(window.localStorage.getItem('cardnd.lang')).toBe('"fr"');
    expect(document.documentElement.lang).toBe('en');
    cleanup();
    // Leaving the page ends its language.
    expect(getLocale()).toBe('fr');
  });

  it('opens the French URL when French is picked on the English page', () => {
    renderAt('/en/car-rental/fez');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Car rental in Fez');
    act(() => setLocale('fr'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture à Fès');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://cardnd.com/location-voiture/fes',
    );
  });

  it('shows a noindex page for an unknown city', async () => {
    renderAt('/location-voiture/paris');
    expect(screen.getByText('Page introuvable')).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
