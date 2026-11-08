import { afterEach } from 'vitest';
import { paramsToSearch } from '@/app/paths';
import { setLocale } from '@/i18n';
import { longStayMeter } from '../vehicle/longStay';
import {
  categoryFromSlug,
  categoryFromUrl,
  filtersFromParams,
  RESULT_CATEGORIES,
  transmissionFromParam,
} from './resultsParams';
import { resultsCountLabel, resultsSeo } from './resultsSeo';

const q = (s: string) => new URLSearchParams(s);

describe('legacy results URLs (P15)', () => {
  it('reads `type=bikes` / `type=cars` of the old grid', () => {
    expect(paramsToSearch(q('type=bikes')).kind).toBe('moto');
    expect(paramsToSearch(q('type=cars')).kind).toBe('car');
    expect(paramsToSearch(q('type=moto')).kind).toBe('moto');
    expect(paramsToSearch(q('type=boat')).kind).toBeUndefined();
  });

  it('reads the old vehicle-page dates `pickup` / `return`', () => {
    expect(paramsToSearch(q('pickup=2026-11-13&return=2026-11-17'))).toMatchObject({
      start: '2026-11-13',
      end: '2026-11-17',
    });
    expect(paramsToSearch(q('pickup=2026-11-13T00:00:00.000Z')).start).toBe('2026-11-13');
    // The current keys win.
    expect(paramsToSearch(q('startDate=2026-12-01&pickup=2026-11-13')).start).toBe('2026-12-01');
  });

  it('reads `transmission=Manual|Automatic` and the new values', () => {
    expect(transmissionFromParam('Manual')).toBe('Manuelle');
    expect(transmissionFromParam('Automatic')).toBe('Automatique');
    expect(transmissionFromParam('auto')).toBe('Automatique');
    expect(transmissionFromParam('manual')).toBe('Manuelle');
    expect(transmissionFromParam('Manual,Automatic')).toBe('all');
    expect(transmissionFromParam(null)).toBe('all');
    expect(filtersFromParams(q('transmission=Automatic&freeDelivery=true'), 'car', undefined)).toMatchObject({
      transmission: 'Automatique',
      freeDelivery: true,
    });
  });

  it('resolves the sitemap category slugs', () => {
    const fr = RESULT_CATEGORIES.car;
    expect(categoryFromSlug('economy', fr)).toBe('Économique');
    expect(categoryFromSlug('luxury', fr)).toBe('Luxe');
    expect(categoryFromSlug('suv-44', fr)).toBe('SUV / 4×4');
    expect(categoryFromSlug('suv-4x4', fr)).toBe('SUV / 4×4');
    // No such category here: every vehicle, never a dead page.
    expect(categoryFromSlug('standard', fr)).toBe('Toutes');
    expect(categoryFromSlug('van-mpv', fr)).toBe('Van / MPV');
    // Server names (e.g. English categories in production) win over the aliases.
    expect(categoryFromSlug('standard', ['Toutes', 'Economy', 'Standard', 'Luxury'])).toBe('Standard');
    expect(categoryFromSlug('economy', ['Toutes', 'Economy'])).toBe('Economy');
    expect(categoryFromSlug('suv-44', ['Toutes', 'SUV 4×4'])).toBe('SUV 4×4');
  });

  it('takes `?category=` before the slug, matching the known names', () => {
    expect(categoryFromUrl('car', 'luxe', 'economy')).toBe('Luxe');
    expect(categoryFromUrl('car', null, 'economy')).toBe('Économique');
    expect(categoryFromUrl('car', 'Cabriolet', undefined)).toBe('Cabriolet');
    expect(categoryFromUrl('moto', null, undefined)).toBe('Toutes');
    // Production stores «Economy » (trailing space): any spelling of the URL selects the server's name.
    const prod = ['Toutes', 'Economy ', 'Luxury'];
    expect(categoryFromUrl('car', 'Economy', undefined, prod)).toBe('Economy ');
    expect(categoryFromUrl('car', ' economy ', undefined, prod)).toBe('Economy ');
    expect(categoryFromSlug('economy', prod)).toBe('Economy ');
  });
});

describe('results paging labels and head', () => {
  it('says «Plus de N modèles» while the server has more pages', () => {
    expect(resultsCountLabel(14, false)).toBe('14 modèles');
    expect(resultsCountLabel(1, false)).toBe('1 modèle');
    expect(resultsCountLabel(20, true)).toBe('Plus de 20 modèles');
  });

  it('builds a French title, one canonical per city or slug, and an ItemList', () => {
    const search = {
      city: 'Marrakech',
      kind: 'car' as const,
      start: '2026-11-13',
      end: '2026-11-17',
      pickupTime: '10:00',
      returnTime: '10:00',
      delivery: false,
    };
    const list = [
      { id: 'a', name: 'Renault Clio' },
      { id: 'b', name: 'Dacia Duster' },
    ] as never[];
    const seo = resultsSeo({ search, category: 'Toutes', list, more: false });
    expect(seo.title).toBe('Location de voitures à Marrakech');
    // A city with a landing page: the results canonicalise onto it (Decision 110); other cities keep the results URL.
    expect(seo.path).toBe('/location-voiture/marrakech');
    expect(resultsSeo({ search: { ...search, city: 'Tangier' }, category: 'Toutes', more: false }).path).toBe(
      '/location-voiture/tanger',
    );
    expect(resultsSeo({ search: { ...search, city: 'Essaouira' }, category: 'Toutes', more: false }).path).toBe(
      '/location-voiture/essaouira',
    );
    expect(resultsSeo({ search: { ...search, city: 'Ouarzazate' }, category: 'Toutes', more: false }).path).toBe(
      '/listings/listing-grid?city=Ouarzazate',
    );
    expect(resultsSeo({ search, category: 'Luxe', more: false }).path).toBe('/listings/listing-grid?city=Marrakech');
    expect(seo.jsonLd).toMatchObject({ '@type': 'ItemList', numberOfItems: 2 });
    expect(JSON.stringify(seo.jsonLd)).toContain('https://cardnd.com/listings/listing-details/b');
    const moto = resultsSeo({ search: { ...search, kind: 'moto' }, category: 'Scooter', more: true });
    expect(moto.title).toBe('Location de motos à Marrakech · Scooter');
    expect(moto.path).toBe('/listings/listing-grid?city=Marrakech&type=moto');
    expect(moto.jsonLd).toBeUndefined();
    // Old category URLs (Decision 114): their city × category page, else the city's own canonical; French labels.
    expect(resultsSeo({ search, category: 'Luxury', slug: 'luxury', more: false }).path).toBe(
      '/location-voiture/marrakech/luxe',
    );
    const eco = resultsSeo({
      search: { ...search, city: 'Tangier' },
      category: 'Economy ',
      slug: 'economy',
      more: false,
    });
    expect(eco.path).toBe('/location-voiture/tanger/economique');
    expect(eco.title).toBe('Location de voitures à Tangier · Économique');
    expect(resultsSeo({ search, category: 'Standard', slug: 'standard', more: false }).path).toBe(
      '/location-voiture/marrakech',
    );
    expect(
      resultsSeo({ search: { ...search, city: 'Ouarzazate' }, category: 'SUV / 4×4', slug: 'suv-44', more: false })
        .path,
    ).toBe('/listings/listing-grid?city=Ouarzazate');
    expect(
      resultsSeo({ search: { ...search, kind: 'moto' }, category: 'Scooter', slug: 'scooter', more: false }).path,
    ).toBe('/listings/listing-grid/scooter');
  });
});

describe('results and long-stay labels in English (P12)', () => {
  afterEach(() => setLocale('fr'));
  const search = {
    city: 'Marrakech',
    kind: 'car' as const,
    start: '2026-11-13',
    end: '2026-11-17',
    pickupTime: '10:00',
    returnTime: '10:00',
    delivery: false,
  };
  it('counts models, builds the head and the meter in the current language', () => {
    setLocale('en');
    expect(resultsCountLabel(14, false)).toBe('14 models');
    expect(resultsCountLabel(1, false)).toBe('1 model');
    expect(resultsCountLabel(20, true)).toBe('More than 20 models');
    const seo = resultsSeo({ search, category: 'Toutes', list: [{ id: 'a', name: 'Clio' }] as never[], more: false });
    expect(seo.title).toBe('Car rental in Marrakech');
    expect(seo.description).toMatch(/^1 model available in Marrakech: total price shown/);
    // The canonical is the same in every language (Decision 95).
    expect(seo.path).toBe('/location-voiture/marrakech');
    expect(resultsSeo({ search: { ...search, kind: 'moto' }, category: 'Scooter', more: false }).title).toBe(
      'Motorbike rental in Marrakech · Scooter',
    );
    expect(longStayMeter(4)).toMatchObject({
      label: '4 / 7 days',
      hint: 'Add 3 days: the discount applies automatically.',
    });
    expect(longStayMeter(1).hint).toBe('Add 6 days: the discount applies automatically.');
  });
  it('keeps the French unchanged', () => {
    expect(longStayMeter(4)).toMatchObject({
      label: '4 / 7 jours',
      hint: 'Ajoutez 3 jours : la remise s’applique automatiquement.',
    });
    expect(longStayMeter(6).hint).toBe('Ajoutez 1 jour : la remise s’applique automatiquement.');
    expect(longStayMeter(30)).toMatchObject({ label: '28 jours et plus', hint: 'Remise maximale appliquée.' });
  });
});
