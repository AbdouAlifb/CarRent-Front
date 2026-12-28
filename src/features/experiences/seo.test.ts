import { describe, expect, it } from 'vitest';
import { EXPERIENCES } from '@/services/mock/fixtures';
import { detailSeo, detailTitle } from './seo';

const types = (jsonLd: object[]) => jsonLd.map((o) => (o as { '@type': string })['@type']);

describe('detailSeo JSON-LD', () => {
  const [base] = EXPERIENCES;
  if (!base) throw new Error('no experience fixture');

  it('sends a Product with its offer when the server prices the experience', () => {
    const { jsonLd } = detailSeo({ ...base, fromPrice: 450, rating: undefined });
    expect(types(jsonLd)).toEqual(['TouristTrip', 'Product', 'BreadcrumbList']);
    expect(jsonLd[1]).toMatchObject({ offers: { price: 450, priceCurrency: 'MAD' } });
  });

  it('sends no Product without a price or a rating (Google marks it invalid)', () => {
    const { jsonLd } = detailSeo({ ...base, fromPrice: null, rating: undefined });
    expect(types(jsonLd)).toEqual(['TouristTrip', 'BreadcrumbList']);
  });

  it('keeps the Product when only a rating is known', () => {
    const { jsonLd } = detailSeo({ ...base, fromPrice: null, rating: { average: 4.8, count: 12 } });
    expect(types(jsonLd)).toEqual(['TouristTrip', 'Product', 'BreadcrumbList']);
  });

  it('links the breadcrumb to the experiences hub, the canonical list (Decision 131)', () => {
    const { jsonLd } = detailSeo({ ...base, fromPrice: 450, rating: undefined });
    const crumbs = jsonLd[2] as { itemListElement: { item: string }[] };
    expect(crumbs.itemListElement[1]?.item).toBe('https://cardnd.com/activites/marrakech');
  });
});

describe('experience page title (audit 2026-12-25)', () => {
  it('adds the city only when the title does not already name it', () => {
    expect(detailTitle('Agafay : quad, dromadaire et dîner', 'Marrakech')).toBe(
      'Agafay : quad, dromadaire et dîner · Marrakech',
    );
    expect(detailTitle('Marrakech : Agafay en quad', 'Marrakech')).toBe('Marrakech : Agafay en quad');
    expect(detailTitle('Excursion depuis FES vers le Sahara', 'Fès')).toBe('Excursion depuis FES vers le Sahara');
    expect(detailTitle('Toubkal en 2 jours', null)).toBe('Toubkal en 2 jours');
  });
});

describe('experience meta description (Decision 129)', () => {
  const [base] = EXPERIENCES;
  if (!base) throw new Error('no experience fixture');
  it('uses the short description, which names no supplier, before the long one', () => {
    const long = 'Évadez-vous à Agafay. Le prestataire Marrakech Day Trips confirme votre prise en charge.';
    const { description } = detailSeo({ ...base, description: long, summary: 'Quad, dromadaire et dîner à Agafay.' });
    expect(description).toBe('Quad, dromadaire et dîner à Agafay.');
  });

  it('falls back to the long description when there is no short one', () => {
    const { description } = detailSeo({ ...base, description: 'Une journée dans l’Atlas.', summary: undefined });
    expect(description).toBe('Une journée dans l’Atlas.');
  });
});
