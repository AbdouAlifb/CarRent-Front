import { describe, expect, it } from 'vitest';
import { CAR_CITIES, EXPERIENCE_CITIES } from '@/features/landing/cities';

interface Entry {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: number;
}
interface SitemapModule {
  buildSitemap(input: Record<string, unknown>): Entry[];
  toXml(entries: Entry[]): string;
  LEGACY_CATEGORY_SLUGS: string[];
  CAR_CITY_SLUGS: string[];
  EXPERIENCE_CITY_SLUGS: string[];
  CAR_CITY_EN_SLUGS: string[];
  EXPERIENCE_CITY_EN_SLUGS: string[];
}

// The generator is a Node script (scripts/generate-sitemap.mjs); its builder is pure.
const SCRIPT = '../../../scripts/generate-sitemap.mjs';
const load = () => import(/* @vite-ignore */ SCRIPT) as Promise<SitemapModule>;

describe('sitemap builder (P10)', () => {
  it('lists the static pages, the legacy category slugs and the city landing pages', async () => {
    const { buildSitemap, LEGACY_CATEGORY_SLUGS, CAR_CITY_SLUGS } = await load();
    const locs = buildSitemap({ today: '2026-11-01' }).map((e) => e.loc);
    expect(locs[0]).toBe('https://cardnd.com/');
    expect(locs).toContain('https://cardnd.com/pages/faq');
    expect(locs).toContain('https://cardnd.com/activities');
    for (const slug of LEGACY_CATEGORY_SLUGS) expect(locs).toContain(`https://cardnd.com/listings/listing-grid/${slug}`);
    for (const slug of CAR_CITY_SLUGS) expect(locs).toContain(`https://cardnd.com/location-voiture/${slug}`);
    expect(locs).toContain('https://cardnd.com/activites/marrakech');
    // English URLs (Decision 112), and no other /en/ page.
    expect(locs.filter((l) => l.includes('/en/'))).toEqual([
      'https://cardnd.com/en/car-rental/marrakech',
      'https://cardnd.com/en/car-rental/casablanca',
      'https://cardnd.com/en/car-rental/rabat',
      'https://cardnd.com/en/car-rental/tangier',
      'https://cardnd.com/en/car-rental/fez',
      'https://cardnd.com/en/car-rental/agadir',
      'https://cardnd.com/en/experiences/marrakech',
    ]);
    expect(buildSitemap({ activitiesEnabled: false }).some((e) => e.loc.includes('/en/experiences/'))).toBe(false);
    expect(locs.some((l) => l.includes('?city='))).toBe(false);
    expect(locs.some((l) => l.includes('/blog'))).toBe(false);
  });

  it('adds cars, bikes, server categories and canonical experience URLs, without duplicates', async () => {
    const { buildSitemap } = await load();
    const entries = buildSitemap({
      site: 'https://example.test/',
      today: '2026-11-01',
      cars: [{ _id: 'c1', updatedAt: '2026-10-02T10:00:00Z' }, { _id: 'c1' }],
      bikes: [{ _id: 'b1' }],
      categories: [
        { slug: 'suv-44', type: 'cars' },
        { slug: 'economique', type: 'cars' },
        { slug: 'scooter', type: 'bikes' },
      ],
      activities: [
        { publicId: 'P1', slug: 'vallee-ourika', citySlug: 'marrakech', updatedAt: '2026-09-01T00:00:00Z' },
        { publicId: 'P2', slug: '', citySlug: 'marrakech' },
      ],
    });
    const locs = entries.map((e) => e.loc);
    expect(locs.filter((l) => l.endsWith('/listing-details/c1'))).toHaveLength(1);
    expect(entries.find((e) => e.loc.endsWith('/listing-details/c1'))?.lastmod).toBe('2026-10-02');
    expect(locs).toContain('https://example.test/listings/listing-details/b1');
    expect(locs.filter((l) => l.endsWith('/listing-grid/suv-44'))).toHaveLength(1);
    expect(locs).toContain('https://example.test/listings/listing-grid/economique');
    expect(locs.some((l) => l.endsWith('/scooter'))).toBe(false);
    expect(locs).toContain('https://example.test/activities/marrakech/vallee-ourika/P1');
    expect(locs.some((l) => l.endsWith('/P2'))).toBe(false);
  });

  it('drops experiences when they are switched off and lists the blog once it has posts', async () => {
    const { buildSitemap } = await load();
    const locs = buildSitemap({
      activitiesEnabled: false,
      activities: [{ publicId: 'P1', slug: 's', citySlug: 'c' }],
      blogs: [{ _id: 'post1' }],
    }).map((e) => e.loc);
    expect(locs.some((l) => l.includes('/activities') || l.includes('/activites/'))).toBe(false);
    expect(locs).toContain('https://cardnd.com/blog');
    expect(locs).toContain('https://cardnd.com/blog/blog-details/post1');
  });

  it('writes valid, escaped XML', async () => {
    const { toXml } = await load();
    const xml = toXml([{ loc: 'https://cardnd.com/listings/listing-grid?city=Fes&x=1', lastmod: '2026-11-01', priority: 0.8 }]);
    expect(xml).toContain('<loc>https://cardnd.com/listings/listing-grid?city=Fes&amp;x=1</loc>');
    expect(xml).toContain('<priority>0.8</priority>');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(doc.getElementsByTagName('url')).toHaveLength(1);
  });

  it('lists exactly the landing cities of the app (Decision 110)', async () => {
    const { CAR_CITY_SLUGS, EXPERIENCE_CITY_SLUGS, CAR_CITY_EN_SLUGS, EXPERIENCE_CITY_EN_SLUGS } = await load();
    expect(CAR_CITY_SLUGS).toEqual(CAR_CITIES.map((c) => c.slug));
    expect(EXPERIENCE_CITY_SLUGS).toEqual(EXPERIENCE_CITIES.map((c) => c.slug));
    expect(CAR_CITY_EN_SLUGS).toEqual(CAR_CITIES.map((c) => c.en));
    expect(EXPERIENCE_CITY_EN_SLUGS).toEqual(EXPERIENCE_CITIES.map((c) => c.en));
  });
});
