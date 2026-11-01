import { paramsToSearch } from '@/app/paths';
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
    expect(seo.path).toBe('/listings/listing-grid?city=Marrakech');
    expect(seo.jsonLd).toMatchObject({ '@type': 'ItemList', numberOfItems: 2 });
    expect(JSON.stringify(seo.jsonLd)).toContain('https://cardnd.com/listings/listing-details/b');
    const moto = resultsSeo({ search: { ...search, kind: 'moto' }, category: 'Scooter', more: true });
    expect(moto.title).toBe('Location de motos à Marrakech · Scooter');
    expect(moto.path).toBe('/listings/listing-grid?city=Marrakech&type=moto');
    expect(moto.jsonLd).toBeUndefined();
    expect(resultsSeo({ search, category: 'Luxe', slug: 'luxury', more: false }).path).toBe(
      '/listings/listing-grid/luxury',
    );
  });
});
