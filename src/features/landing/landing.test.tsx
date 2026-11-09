import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { PreferencesProvider } from '@/app/state/preferences';
import { VehicleSearchProvider } from '@/app/state/vehicleSearch';
import { EnglishPages } from '@/app/EnglishPages';
import { ToastProvider } from '@/design-system';
import { getLocale, getT, setLocale } from '@/i18n';
import { api } from '@/services';
import type { VehicleSummary } from '@/services/domain';
import CarCityPage, { EnglishCarCityPage } from './pages/CarCityPage';
import CarSubPage, { EnglishCarSubPage } from './pages/CarSubPage';
import HubPage, { EnglishHubPage } from './pages/HubPage';
import {
  CAR_CITIES,
  EXPERIENCE_CITIES,
  LANDING_PAGES,
  carCityOf,
  carSubPage,
  frenchPathOf,
  inCategory,
  landingPath,
  legacyCategoryKey,
  mainCity,
  MIN_CATEGORY_CARS,
  thinCategories,
  type LandingCity,
} from './cities';
import { messages } from './i18n';
import { carCitySeo, experienceCitySeo, landingSeo, liveJsonLd } from './seo';

afterEach(() => {
  setLocale('fr');
  cleanup();
});

describe('landing registry (Decisions 110, 114)', () => {
  it('maps backend spellings to their page', () => {
    expect(carCityOf('Marrakech')?.slug).toBe('marrakech');
    expect(carCityOf('Tangier')?.slug).toBe('tanger');
    expect(carCityOf('Tanger')?.slug).toBe('tanger');
    expect(carCityOf('Fès')?.slug).toBe('fes');
    expect(carCityOf('Fes')?.slug).toBe('fes');
    expect(carCityOf('Kénitra')?.slug).toBe('kenitra');
    expect(carCityOf('Meknes')?.slug).toBe('meknes');
    expect(carCityOf('Tétouan')?.slug).toBe('tetouan');
    // Airport rows, with the en dash of the demo data or the API's hyphen.
    expect(carCityOf('Marrakech – Aéroport')?.slug).toBe('marrakech');
    expect(carCityOf('Casablanca - Aéroport Mohammed V')?.slug).toBe('casablanca');
    // Too little inventory for a page (4 cars, 1 agency on 2026-11-07).
    expect(carCityOf('Ouarzazate')).toBeUndefined();
    expect(carCityOf('Laayoune')).toBeUndefined();
  });

  it('holds the hub, 13 cities, 6 airports and 24 city × category pages, each with unique French and English URLs', () => {
    const kinds = LANDING_PAGES.map((p) => p.kind);
    expect(kinds.filter((k) => k === 'hub')).toHaveLength(1);
    expect(kinds.filter((k) => k === 'city')).toHaveLength(13);
    expect(kinds.filter((k) => k === 'airport')).toHaveLength(6);
    expect(kinds.filter((k) => k === 'category')).toHaveLength(24);
    const all = LANDING_PAGES.flatMap((p) => [landingPath(p, 'fr'), landingPath(p, 'en')]);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((p) => p.startsWith('/en/'))).toHaveLength(LANDING_PAGES.length);
    expect(all).toEqual(
      expect.arrayContaining([
        '/location-voiture-maroc',
        '/en/car-rental/morocco',
        '/location-voiture/marrakech/aeroport-menara',
        '/location-voiture/casablanca/aeroport-mohammed-v',
        '/location-voiture/rabat/aeroport-rabat-sale',
        '/location-voiture/tanger/aeroport-ibn-battouta',
        '/location-voiture/fes/aeroport-fes-saiss',
        '/location-voiture/agadir/aeroport-al-massira',
        '/en/car-rental/tangier/airport',
        '/location-voiture/marrakech/automatique',
        '/location-voiture/agadir/suv-4x4',
        '/location-voiture/rabat/economique',
        '/location-voiture/fes/luxe',
        '/en/car-rental/fez/luxury',
        '/en/car-rental/casablanca/economy',
        '/location-voiture/dakhla',
        '/en/car-rental/meknes',
      ]),
    );
    // No English city slug collides with the hub.
    expect(CAR_CITIES.some((c) => c.en === 'morocco')).toBe(false);
  });

  it('resolves the pages under a city in the URL language only', () => {
    expect(carSubPage('marrakech', 'aeroport-menara')?.kind).toBe('airport');
    expect(carSubPage('tangier', 'airport', 'en')?.kind).toBe('airport');
    expect(carSubPage('tanger', 'airport', 'en')).toBeUndefined();
    expect(carSubPage('marrakech', 'airport')).toBeUndefined();
    const cat = carSubPage('casablanca', 'suv-4x4');
    expect(cat?.kind === 'category' && cat.category.key).toBe('suv4x4');
    expect(carSubPage('fez', 'economy', 'en')?.kind).toBe('category');
    expect(carSubPage('fes', 'economy')).toBeUndefined();
    // Cities without airport or category pages.
    expect(carSubPage('kenitra', 'automatique')).toBeUndefined();
    expect(carSubPage('paris', 'luxe')).toBeUndefined();
  });

  it('puts each car in its category pages (live backend names and demo names)', () => {
    const v = (category: string, transmission = 'Manuelle') => ({ category, transmission });
    expect(inCategory('automatique', v('Economy ', 'Automatique'))).toBe(true);
    expect(inCategory('automatique', v('Economy ', 'Automatic'))).toBe(true);
    expect(inCategory('automatique', v('Economy ', 'Manual'))).toBe(false);
    expect(inCategory('economique', v('Economy '))).toBe(true);
    expect(inCategory('economique', v('Économique'))).toBe(true);
    expect(inCategory('economique', v('Standard'))).toBe(false);
    expect(inCategory('suv4x4', v('SUV / 4×4'))).toBe(true);
    expect(inCategory('suv4x4', v('Luxury SUV'))).toBe(true);
    expect(inCategory('luxe', v('Luxury SUV'))).toBe(true);
    expect(inCategory('luxe', v('Luxury'))).toBe(true);
    expect(inCategory('luxe', v('Luxe'))).toBe(true);
    expect(inCategory('luxe', v('Sport'))).toBe(false);
    expect(inCategory('suv4x4', v(''))).toBe(false);
  });

  it('maps the old category slugs', () => {
    expect(legacyCategoryKey('economy')).toBe('economique');
    expect(legacyCategoryKey('suv-44')).toBe('suv4x4');
    expect(legacyCategoryKey('Luxury')).toBe('luxe');
    expect(legacyCategoryKey('standard')).toBeUndefined();
  });

  it('gives the French version of every English landing URL', () => {
    for (const p of LANDING_PAGES) expect(frenchPathOf(landingPath(p, 'en'))).toBe(landingPath(p, 'fr'));
    expect(frenchPathOf('/en/car-rental/fez')).toBe('/location-voiture/fes');
    expect(frenchPathOf('/en/experiences/marrakech')).toBe('/activites/marrakech');
    expect(frenchPathOf('/en/car-rental/tanger')).toBeUndefined();
    expect(frenchPathOf('/en/car-rental/tangier/aeroport-ibn-battouta')).toBeUndefined();
    expect(frenchPathOf('/location-voiture/fes')).toBeUndefined();
  });
});

describe('thin city × category pages (doorway rule)', () => {
  const car = (category: string, transmission = 'Manuelle') => ({ category, transmission }) as VehicleSummary;
  it('marks a category with fewer than MIN_CATEGORY_CARS cars, and nothing while the cars are unknown', () => {
    const fes = mainCity('fes');
    const cars = [
      ...Array.from({ length: MIN_CATEGORY_CARS }, () => car('Economy')),
      ...Array.from({ length: MIN_CATEGORY_CARS - 1 }, () => car('Luxury', 'Automatique')),
    ];
    const thin = thinCategories(fes, cars);
    expect(thin.has('economique')).toBe(false);
    // 7 luxury cars, all automatic: both pages thin; no SUV at all.
    expect(thin.has('luxe')).toBe(true);
    expect(thin.has('automatique')).toBe(true);
    expect(thin.has('suv4x4')).toBe(true);
    expect(thinCategories(fes, undefined).size).toBe(0);
    // A city without category pages has none to hide.
    expect(thinCategories(CAR_CITIES.find((c) => c.slug === 'kenitra') as LandingCity, []).size).toBe(0);
  });
});

describe('landing heads (Decisions 110, 112, 114)', () => {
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
      expect(h.jsonLd[1]).toMatchObject({ '@type': 'FAQPage' });
    }
    expect(experienceCitySeo(EXPERIENCE_CITIES[0] as LandingCity)).toMatchObject({
      title: 'Activités à Marrakech : excursions et expériences à réserver',
      path: '/activites/marrakech',
    });
  });

  it('gives every landing page a unique title and description, breadcrumbs and its questions as FAQPage', () => {
    for (const lang of ['fr', 'en'] as const) {
      const t = getT(messages, lang);
      const heads = LANDING_PAGES.map((p) => landingSeo(p, t, lang));
      expect(new Set(heads.map((h) => h.title)).size).toBe(heads.length);
      expect(new Set(heads.map((h) => h.description)).size).toBe(heads.length);
      for (const [i, h] of heads.entries()) {
        const p = LANDING_PAGES[i];
        if (!p) throw new Error('page');
        expect(h.path).toBe(landingPath(p, lang));
        expect(h.alternates).toEqual({ fr: landingPath(p, 'fr'), en: landingPath(p, 'en') });
        expect(h.description.length).toBeLessThanOrEqual(200);
        // No live number in a head: it would go stale between deploys.
        expect(h.title).not.toMatch(/\d{3}/);
        const [crumbs, faq] = h.jsonLd as [
          { '@type': string; itemListElement: { item: string }[] },
          { '@type': string; mainEntity: { name: string; acceptedAnswer: { text: string } }[] },
        ];
        expect(crumbs['@type']).toBe('BreadcrumbList');
        expect(crumbs.itemListElement.at(-1)?.item).toBe(`https://cardnd.com${h.path}`);
        expect(faq['@type']).toBe('FAQPage');
        expect(faq.mainEntity.length).toBeGreaterThanOrEqual(4);
        for (const q of faq.mainEntity) {
          expect(q.name.length).toBeGreaterThan(10);
          expect(q.acceptedAnswer.text.length).toBeGreaterThan(30);
        }
      }
    }
    const airport = landingSeo({ kind: 'airport', city: CAR_CITIES[0] as never });
    // No delivery promise in a title (delivery depends on the agency).
    expect(airport.title).toBe('Location voiture aéroport Marrakech-Ménara (RAK) : agences vérifiées');
    expect((airport.jsonLd[0] as { itemListElement: { name: string }[] }).itemListElement.map((i) => i.name)).toEqual([
      'Accueil',
      'Location de voiture au Maroc',
      'Location de voiture à Marrakech',
      'Aéroport Marrakech-Ménara',
    ]);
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
    expect(CAR_CITIES.map((c) => c.en)).toEqual([
      'marrakech',
      'casablanca',
      'rabat',
      'tangier',
      'fez',
      'agadir',
      'kenitra',
      'nador',
      'meknes',
      'essaouira',
      'tetouan',
      'oujda',
      'dakhla',
    ]);
    expect(experienceCitySeo(EXPERIENCE_CITIES[0] as LandingCity, undefined, 'en')).toMatchObject({
      path: '/en/experiences/marrakech',
      alternates: { fr: '/activites/marrakech', en: '/en/experiences/marrakech' },
    });
  });

  it('marks up the cars shown as an ItemList, never as a Product offer', () => {
    const shown = [
      { id: 'a', name: 'Dacia Logan', pricePerDay: 287.5 },
      { id: 'b', name: 'Kia Picanto', pricePerDay: 300 },
    ] as VehicleSummary[];
    const ld = liveJsonLd({ name: 'Location de voiture à Marrakech', shown });
    expect(ld).toHaveLength(1);
    expect(ld[0]).toMatchObject({ '@type': 'ItemList', numberOfItems: 2 });
    expect(JSON.stringify(ld)).toContain('https://cardnd.com/listings/listing-details/b');
    expect(JSON.stringify(ld)).not.toMatch(/Product|AggregateOffer/);
    expect(liveJsonLd({ name: 'x', shown: [] })).toEqual([]);
  });
});

const renderAt = (url: string) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PreferencesProvider>
        <ToastProvider>
          <VehicleSearchProvider>
            <MemoryRouter initialEntries={[url]}>
              <Routes>
                <Route path="/location-voiture-maroc" element={<HubPage />} />
                <Route path="/location-voiture/:citySlug" element={<CarCityPage />} />
                <Route path="/location-voiture/:citySlug/:pageSlug" element={<CarSubPage />} />
                <Route element={<EnglishPages />}>
                  <Route path="/en/car-rental/morocco" element={<EnglishHubPage />} />
                  <Route path="/en/car-rental/:citySlug" element={<EnglishCarCityPage />} />
                  <Route path="/en/car-rental/:citySlug/:pageSlug" element={<EnglishCarSubPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </VehicleSearchProvider>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  );
};

const hreflang = () =>
  Array.from(document.head.querySelectorAll('link[rel="alternate"]')).map(
    (l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href')}`,
  );
const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');
const jsonLdTypes = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).flatMap((s) =>
    ([JSON.parse(s.textContent ?? '[]')].flat() as { '@type': string }[]).map((o) => o['@type']),
  );
const navLinks = (name: string) =>
  within(screen.getByRole('navigation', { name }))
    .getAllByRole('link')
    .map((a) => a.getAttribute('href'));

describe('CarCityPage', () => {
  it('renders the H1, the city texts, the questions and links to its airport, categories, the hub and other cities', async () => {
    renderAt('/location-voiture/casablanca');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture à Casablanca');
    expect(screen.getByText(/Mohammed V \(CMN\) se trouve à Nouaceur/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Circuler et se garer à Casablanca' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Idées d’itinéraires au départ de Casablanca' })).toBeInTheDocument();
    expect(screen.getByText(/^Combien coûte une location de voiture à Casablanca/)).toBeInTheDocument();
    expect(navLinks('Aéroport et types de voiture')).toEqual([
      '/location-voiture/casablanca/aeroport-mohammed-v',
      '/location-voiture/casablanca/automatique',
      '/location-voiture/casablanca/suv-4x4',
      '/location-voiture/casablanca/economique',
      '/location-voiture/casablanca/luxe',
    ]);
    const others = navLinks('Location de voiture dans d’autres villes');
    expect(others).toHaveLength(13);
    expect(others.slice(0, 3)).toEqual([
      '/location-voiture/marrakech',
      '/location-voiture/rabat',
      '/location-voiture/tanger',
    ]);
    expect(others.at(-1)).toBe('/location-voiture-maroc');
    // Live numbers and cars, without dates: the CTA opens the results of the city.
    await waitFor(() => expect(document.body.textContent).toMatch(/\d+ voitures · \d+ agences? vérifiées? · dès /));
    expect(screen.getByRole('link', { name: /Voir les voitures disponibles/ }).getAttribute('href')).toBe(
      '/listings/listing-grid?city=Casablanca&type=car',
    );
    await waitFor(() =>
      expect(jsonLdTypes()).toEqual(expect.arrayContaining(['BreadcrumbList', 'FAQPage', 'ItemList'])),
    );
    expect(jsonLdTypes()).not.toContain('Product');
  });

  it('links a city without its own airport to the nearest airport page', () => {
    renderAt('/location-voiture/kenitra');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture à Kénitra');
    expect(navLinks('Aéroport et types de voiture')).toEqual(['/location-voiture/rabat/aeroport-rabat-sale']);
  });

  it('carries reciprocal hreflang on the French page', () => {
    renderAt('/location-voiture/tanger');
    expect(hreflang()).toEqual([
      'fr https://cardnd.com/location-voiture/tanger',
      'en https://cardnd.com/en/car-rental/tangier',
      'x-default https://cardnd.com/location-voiture/tanger',
    ]);
    expect(canonical()).toBe('https://cardnd.com/location-voiture/tanger');
  });

  it('renders the English URL in English without storing the language, with English links (Decision 112)', () => {
    window.localStorage.setItem('cardnd.lang', '"fr"');
    renderAt('/en/car-rental/tangier');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Car rental in Tangier');
    expect(canonical()).toBe('https://cardnd.com/en/car-rental/tangier');
    expect(hreflang()).toEqual([
      'fr https://cardnd.com/location-voiture/tanger',
      'en https://cardnd.com/en/car-rental/tangier',
      'x-default https://cardnd.com/location-voiture/tanger',
    ]);
    const others = navLinks('Car rental in other cities');
    expect(others.slice(0, 4)).toEqual([
      '/en/car-rental/marrakech',
      '/en/car-rental/casablanca',
      '/en/car-rental/rabat',
      '/en/car-rental/fez',
    ]);
    expect(navLinks('Airport and car types')[0]).toBe('/en/car-rental/tangier/airport');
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
    expect(canonical()).toBe('https://cardnd.com/location-voiture/fes');
  });

  it('shows a noindex page for an unknown city', () => {
    renderAt('/location-voiture/paris');
    expect(screen.getByText('Page introuvable')).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});

describe('HubPage', () => {
  it('renders the head term H1, live numbers, every city, airport and category page, and the questions', async () => {
    renderAt('/location-voiture-maroc');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture au Maroc');
    expect(canonical()).toBe('https://cardnd.com/location-voiture-maroc');
    expect(hreflang()).toContain('en https://cardnd.com/en/car-rental/morocco');
    // «N voitures · N agences vérifiées · dès X / jour» from the cars online (no dates).
    await waitFor(() => expect(document.body.textContent).toMatch(/\d+ voitures · \d+ agences? vérifiées? · dès /));
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    for (const c of CAR_CITIES) expect(hrefs).toContain(`/location-voiture/${c.slug}`);
    expect(hrefs).toContain('/location-voiture/agadir/aeroport-al-massira');
    expect(hrefs).toContain('/location-voiture/fes/automatique');
    expect(hrefs).toContain('/location-voiture/marrakech/luxe');
    expect(screen.getByRole('heading', { name: 'Questions fréquentes' })).toBeInTheDocument();
    expect(jsonLdTypes()).toEqual(expect.arrayContaining(['BreadcrumbList', 'FAQPage', 'ItemList']));
    expect(jsonLdTypes()).not.toContain('Product');
  });

  it('exists in English', () => {
    renderAt('/en/car-rental/morocco');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Car rental in Morocco');
    expect(canonical()).toBe('https://cardnd.com/en/car-rental/morocco');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('/en/car-rental/tangier/airport');
  });
});

describe('CarSubPage', () => {
  it('renders an airport page with its own texts, questions and links', () => {
    renderAt('/location-voiture/marrakech/aeroport-menara');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Location de voiture à l’aéroport Marrakech-Ménara',
    );
    expect(screen.getByRole('heading', { name: 'Vol tard le soir ou tôt le matin' })).toBeInTheDocument();
    expect(screen.getByText(/^La livraison à l’aéroport Marrakech-Ménara est-elle payante/)).toBeInTheDocument();
    expect(canonical()).toBe('https://cardnd.com/location-voiture/marrakech/aeroport-menara');
    expect(hreflang()[1]).toBe('en https://cardnd.com/en/car-rental/marrakech/airport');
    expect(navLinks('Autour de Marrakech')[0]).toBe('/location-voiture/marrakech');
    expect(navLinks('Location de voiture dans les autres aéroports')).toHaveLength(5);
  });

  it('renders a category page with the cars of that category only', async () => {
    renderAt('/location-voiture/marrakech/automatique');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Location de voiture automatique à Marrakech');
    expect(screen.getByRole('link', { name: /Voir à mes dates/ }).getAttribute('href')).toBe(
      '/listings/listing-grid?city=Marrakech&type=car&transmission=auto',
    );
    const rail = screen.getByRole('heading', { name: 'En ligne à Marrakech' }).closest('section') as HTMLElement;
    const cards = await within(rail).findAllByRole('article');
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(card).toHaveTextContent(/Automatique/);
    // Its own lead and its own question for this city and category.
    expect(screen.getByText(getT(messages)('cat.marrakech.automatique.lead'))).toBeInTheDocument();
    const question = getT(messages)('cat.marrakech.automatique.faq.q');
    expect(document.body.textContent).toContain(question);
    // The sibling category pages too thin to be indexed (fewer than MIN_CATEGORY_CARS cars) are not linked.
    const { vehicles } = await api.vehicles.online('Marrakech');
    const thin = thinCategories(mainCity('marrakech'), vehicles);
    expect(navLinks('Autres types de voiture à Marrakech')).toEqual([
      ...(['suv-4x4', 'economique', 'luxe'] as const)
        .filter((slug) => !thin.has(slug === 'suv-4x4' ? 'suv4x4' : slug))
        .map((slug) => `/location-voiture/marrakech/${slug}`),
      '/location-voiture/marrakech',
      '/location-voiture/marrakech/aeroport-menara',
    ]);
    // This page itself: noindex when it is thin.
    const robots = document.head.querySelector('meta[name="robots"]')?.getAttribute('content');
    expect(robots).toBe(thin.has('automatique') ? 'noindex, nofollow' : undefined);
  });

  it('renders the English category URL in English', () => {
    renderAt('/en/car-rental/agadir/luxury');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Luxury car rental in Agadir');
    expect(canonical()).toBe('https://cardnd.com/en/car-rental/agadir/luxury');
  });

  it('shows a noindex page for an unknown sub-page', () => {
    renderAt('/location-voiture/marrakech/aeroport');
    expect(screen.getByText('Page introuvable')).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
