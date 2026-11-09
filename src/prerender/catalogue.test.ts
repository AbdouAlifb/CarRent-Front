// @vitest-environment node
import { describe, expect, it } from 'vitest';

interface DetailPage {
  path: string;
  kind: 'vehicle' | 'experience';
  updatedAt?: string;
  createdAt?: string;
}
interface CatalogueModule {
  detailPages(input: Record<string, unknown>): DetailPage[];
  fetchCatalogue(
    api: string,
    options: { fetch: (url: string, init?: RequestInit) => Promise<Response> },
  ): Promise<{
    cars: unknown[];
    bikes: unknown[];
    activities: unknown[];
    activitiesEnabled: boolean;
  }>;
}

// Shared by scripts/generate-sitemap.mjs and scripts/prerender.mjs (Decision 118).
const SCRIPT = '../../scripts/catalogue.mjs';
const load = () => import(/* @vite-ignore */ SCRIPT) as Promise<CatalogueModule>;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8' } });

describe('vehicle and experience pages of the catalogue (Decision 118)', () => {
  it('lists every car and bike, then every published experience at its canonical URL, each once', async () => {
    const { detailPages } = await load();
    const pages = detailPages({
      cars: [{ _id: 'c1', updatedAt: '2026-11-01T10:00:00Z' }, { _id: 'c2' }, { _id: 'c1' }, { name: 'no id' }],
      bikes: [{ _id: 'b1', createdAt: '2026-10-01T10:00:00Z' }],
      activities: [
        { publicId: 'P1', slug: 'quad agafay', citySlug: 'marrakech', updatedAt: '2026-10-15T06:35:05Z' },
        { publicId: 'P2', slug: '', citySlug: 'fes' },
      ],
    });
    expect(pages).toEqual([
      {
        path: '/listings/listing-details/c1',
        kind: 'vehicle',
        updatedAt: '2026-11-01T10:00:00Z',
        createdAt: undefined,
      },
      { path: '/listings/listing-details/c2', kind: 'vehicle', updatedAt: undefined, createdAt: undefined },
      {
        path: '/listings/listing-details/b1',
        kind: 'vehicle',
        updatedAt: undefined,
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        path: '/activities/marrakech/quad%20agafay/P1',
        kind: 'experience',
        updatedAt: '2026-10-15T06:35:05Z',
        createdAt: undefined,
      },
    ]);
  });

  it('has no experience page while experiences are off, and nothing without a catalogue', async () => {
    const { detailPages } = await load();
    const activities = [{ publicId: 'P1', slug: 'quad', citySlug: 'marrakech' }];
    expect(detailPages({ activities, activitiesEnabled: false })).toEqual([]);
    expect(detailPages({})).toEqual([]);
    expect(detailPages({ cars: null, bikes: null, activities: null })).toEqual([]);
  });

  it('reads the catalogue with GET only, every page of the cars, without experiences when they are off', async () => {
    const { fetchCatalogue } = await load();
    const calls: { url: string; method?: string }[] = [];
    const fetch = (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method });
      const { pathname, searchParams } = new URL(url);
      if (pathname === '/api/config/platform') return Promise.resolve(json({ activitiesEnabled: false }));
      if (pathname === '/api/client/cars')
        return Promise.resolve(json({ cars: [{ _id: `c${searchParams.get('page')}` }], totalPages: 2 }));
      if (pathname === '/api/client/bikes') return Promise.resolve(json({ bikes: [], totalPages: 1 }));
      return Promise.resolve(new Response('not found', { status: 404 }));
    };
    const catalogue = await fetchCatalogue('https://api.example', { fetch });
    expect(catalogue.cars).toEqual([{ _id: 'c1' }, { _id: 'c2' }]);
    expect(catalogue.activitiesEnabled).toBe(false);
    expect(catalogue.activities).toEqual([]);
    expect(calls.every((c) => c.method === 'GET')).toBe(true);
    expect(calls.some((c) => c.url.includes('/activities/'))).toBe(false);
  });

  it('keeps the cars when an optional call times out or fails on the network', async () => {
    const { fetchCatalogue } = await load();
    const fetch = (url: string) => {
      const { pathname } = new URL(url);
      if (pathname === '/api/client/cars') return Promise.resolve(json({ cars: [{ _id: 'c1' }], totalPages: 1 }));
      if (pathname === '/api/client/bikes') return Promise.resolve(json({ bikes: [], totalPages: 1 }));
      return Promise.reject(new DOMException('The operation timed out.', 'TimeoutError'));
    };
    const catalogue = await fetchCatalogue('https://api.example', { fetch });
    expect(catalogue.cars).toEqual([{ _id: 'c1' }]);
    expect(catalogue.activities).toEqual([]);
  });

  it('fails when the cars cannot be read (the caller goes on without these pages)', async () => {
    const { fetchCatalogue } = await load();
    const fetch = () => Promise.resolve(new Response('down', { status: 503 }));
    await expect(fetchCatalogue('https://api.example', { fetch })).rejects.toThrow(/HTTP 503/);
  });
});
