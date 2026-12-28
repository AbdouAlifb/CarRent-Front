import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANDING_PAGES, landingPath } from '@/features/landing/cities';
import { staticHeads } from '@/prerender/heads';

interface Entry {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: number;
  alternates?: { fr: string; en: string };
}
interface SitemapModule {
  buildSitemap(input: Record<string, unknown>): Entry[];
  toXml(entries: Entry[]): string;
  pageWeight(path: string): { changefreq: string; priority: number };
  indexable(dist: string, path: string): boolean;
}

// The generator is a Node script (scripts/generate-sitemap.mjs); its builder is pure. The CLI feeds it the static
// heads (`staticHeads()`), as here.
const SCRIPT = '../../../scripts/generate-sitemap.mjs';
const load = () => import(/* @vite-ignore */ SCRIPT) as Promise<SitemapModule>;
const pages = () =>
  staticHeads().map((h) => ({ path: h.path, alternates: h.alternates, activities: h.activities, canonical: h.canonical }));

describe('sitemap builder (P10, Decision 114)', () => {
  it('lists the home, every static head and every landing page in French and English', async () => {
    const { buildSitemap } = await load();
    const entries = buildSitemap({ pages: pages() });
    const locs = entries.map((e) => e.loc);
    expect(locs[0]).toBe('https://cardnd.com/');
    expect(new Set(locs).size).toBe(locs.length);
    // The results page without a query canonicalises to a landing page: not listed.
    expect(locs).not.toContain('https://cardnd.com/listings/listing-grid');
    expect(locs).toContain('https://cardnd.com/pages/faq');
    // `/activities` canonicalises to the experiences hub while Marrakech is the only city (Decision 131).
    expect(locs).not.toContain('https://cardnd.com/activities');
    expect(locs).toContain('https://cardnd.com/activites/marrakech');
    for (const p of LANDING_PAGES) {
      expect(locs).toContain(`https://cardnd.com${landingPath(p, 'fr')}`);
      expect(locs).toContain(`https://cardnd.com${landingPath(p, 'en')}`);
    }
    expect(locs).toContain('https://cardnd.com/location-voiture-maroc');
    expect(locs).toContain('https://cardnd.com/location-voiture/marrakech/aeroport-menara');
    expect(locs).toContain('https://cardnd.com/en/car-rental/casablanca/automatic');
    // The old category URLs redirect or canonicalise to the city × category pages: never listed.
    expect(locs.some((l) => /listing-grid\/./.test(l))).toBe(false);
    expect(locs.some((l) => l.includes('?'))).toBe(false);
    expect(locs.some((l) => l.includes('/blog'))).toBe(false);
    // No real date for a static or landing page: no lastmod (never the build day).
    for (const e of entries) expect(e.lastmod).toBeUndefined();
    // hreflang alternates on the landing pages, both versions pointing to the same pair.
    const fes = entries.find((e) => e.loc === 'https://cardnd.com/en/car-rental/fez');
    expect(fes?.alternates).toEqual({
      fr: 'https://cardnd.com/location-voiture/fes',
      en: 'https://cardnd.com/en/car-rental/fez',
    });
    expect(entries.find((e) => e.loc === 'https://cardnd.com/pages/faq')?.alternates).toBeUndefined();
  });

  it('weighs the hub, the cities and the sub-pages, English a step lower', async () => {
    const { pageWeight } = await load();
    expect(pageWeight('/location-voiture-maroc').priority).toBe(0.9);
    expect(pageWeight('/en/car-rental/morocco').priority).toBe(0.8);
    expect(pageWeight('/location-voiture/marrakech').priority).toBe(0.8);
    expect(pageWeight('/en/car-rental/marrakech').priority).toBe(0.7);
    expect(pageWeight('/location-voiture/marrakech/luxe').priority).toBe(0.7);
    expect(pageWeight('/en/car-rental/marrakech/luxury').priority).toBe(0.6);
    expect(pageWeight('/pages/terms-condition').priority).toBe(0.3);
  });

  it('adds cars, bikes and canonical experience URLs, without duplicates', async () => {
    const { buildSitemap } = await load();
    const entries = buildSitemap({
      site: 'https://example.test/',
      cars: [{ _id: 'c1', updatedAt: '2026-10-02T10:00:00Z' }, { _id: 'c1' }],
      bikes: [{ _id: 'b1' }],
      activities: [
        { publicId: 'P1', slug: 'vallee-ourika', citySlug: 'marrakech', updatedAt: '2026-09-01T00:00:00Z' },
        { publicId: 'P2', slug: '', citySlug: 'marrakech' },
      ],
    });
    const locs = entries.map((e) => e.loc);
    expect(locs.filter((l) => l.endsWith('/listing-details/c1'))).toHaveLength(1);
    expect(entries.find((e) => e.loc.endsWith('/listing-details/c1'))?.lastmod).toBe('2026-10-02');
    // Real record dates only: a bike without one has no lastmod.
    expect(entries.find((e) => e.loc.endsWith('/listing-details/b1'))?.lastmod).toBeUndefined();
    expect(entries.find((e) => e.loc.endsWith('/P1'))?.lastmod).toBe('2026-09-01');
    expect(locs).toContain('https://example.test/listings/listing-details/b1');
    expect(locs).toContain('https://example.test/activities/marrakech/vallee-ourika/P1');
    expect(locs.some((l) => l.endsWith('/P2'))).toBe(false);
  });

  it('drops experiences when they are switched off and lists the blog once it has posts', async () => {
    const { buildSitemap } = await load();
    const locs = buildSitemap({
      pages: pages(),
      activitiesEnabled: false,
      activities: [{ publicId: 'P1', slug: 's', citySlug: 'c' }],
      blogs: [{ _id: 'post1' }],
    }).map((e) => e.loc);
    expect(
      locs.some((l) => l.includes('/activities') || l.includes('/activites/') || l.includes('/experiences/')),
    ).toBe(false);
    expect(locs).toContain('https://cardnd.com/location-voiture-maroc');
    expect(locs).toContain('https://cardnd.com/blog');
    expect(locs).toContain('https://cardnd.com/blog/blog-details/post1');
  });

  it('writes valid, escaped XML with hreflang links', async () => {
    const { toXml } = await load();
    const xml = toXml([
      { loc: 'https://cardnd.com/listings/listing-grid?city=Fes&x=1', lastmod: '2026-11-01', priority: 0.8 },
      {
        loc: 'https://cardnd.com/location-voiture/fes',
        lastmod: '2026-11-01',
        alternates: { fr: 'https://cardnd.com/location-voiture/fes', en: 'https://cardnd.com/en/car-rental/fez' },
      },
    ]);
    expect(xml).toContain('<loc>https://cardnd.com/listings/listing-grid?city=Fes&amp;x=1</loc>');
    expect(xml).toContain('<priority>0.8</priority>');
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="en" href="https://cardnd.com/en/car-rental/fez"/>');
    expect(xml).toContain('hreflang="x-default" href="https://cardnd.com/location-voiture/fes"');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(doc.getElementsByTagName('url')).toHaveLength(2);
  });

  it('leaves out a page the prerender marked noindex (thin city × category page)', async () => {
    const { indexable } = await load();
    const dist = mkdtempSync(join(tmpdir(), 'sitemap-'));
    mkdirSync(join(dist, 'location-voiture/fes'), { recursive: true });
    writeFileSync(
      join(dist, 'location-voiture/fes/luxe.html'),
      '<head><meta data-static-head name="robots" content="noindex, nofollow" /></head>',
    );
    writeFileSync(join(dist, 'location-voiture/fes.html'), '<head><title>Fès</title></head>');
    expect(indexable(dist, '/location-voiture/fes/luxe')).toBe(false);
    expect(indexable(dist, '/location-voiture/fes')).toBe(true);
    // Not prerendered here (sitemap written on its own): listed.
    expect(indexable(dist, '/pages/faq')).toBe(true);
  });
});
