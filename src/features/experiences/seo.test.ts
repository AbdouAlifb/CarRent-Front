import { EXPERIENCES } from '@/services/mock/fixtures';
import { detailSeo } from './seo';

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
});
