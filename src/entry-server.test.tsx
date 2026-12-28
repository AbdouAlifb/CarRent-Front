// @vitest-environment node
/**
 * The build-time render (`src/entry-server.tsx`): the landing and content pages' HTML holds what crawlers need
 * (H1, copy, FAQ, internal links) in the page's language, without head tags (they come from `heads.ts`).
 */
import type { DehydratedState } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/services';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { detailPath } from '@/features/experiences/selection';
import { ALL_CATEGORIES } from '@/services/domain';
import { isBuildQuery, isJsonSafe, prefetch, render } from './entry-server';

async function html(path: string, locale: 'fr' | 'en' = 'fr', data: DehydratedState | null = null) {
  const { prelude, universe } = await render(path, locale, data);
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  // Without the markers React puts between adjacent text nodes («14<!-- --> voitures»).
  return { body: Buffer.concat(chunks).toString('utf8').replaceAll('<!-- -->', ''), universe };
}

/** The JSON-LD objects of a body (`<JsonLd>`: one object or a list per script). */
const jsonLd = (body: string): Record<string, unknown>[] =>
  [...body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].flatMap((m) => {
    const v = JSON.parse(m[1] ?? 'null') as Record<string, unknown> | Record<string, unknown>[];
    return Array.isArray(v) ? v : [v];
  });

afterEach(() => vi.restoreAllMocks());

describe('prerendered page bodies', () => {
  it('renders a city landing page with its H1, FAQ and links to the other cities, in French', async () => {
    const { body, universe } = await html('/location-voiture/marrakech');
    expect(universe).toBe('veh');
    expect(body).toMatch(/<h1[^>]*>Location de voiture à <span[^>]*>Marrakech<\/span><\/h1>/);
    expect(body).toContain('Questions fréquentes');
    expect(body).toContain('href="/location-voiture/casablanca"');
    expect(body).not.toMatch(/<title|rel="canonical"|application\/ld\+json/);
    // In order, without out-of-order Suspense segments revealed by scripts.
    expect(body).not.toMatch(/<script|<template/);
  }, 30_000);

  it('renders an English landing page in English, with an English shell', async () => {
    const { body } = await html('/en/car-rental/marrakech', 'en');
    expect(body).toMatch(/<h1[^>]*>Car rental in <span[^>]*>Marrakech<\/span><\/h1>/);
    expect(body).toContain('Frequently asked questions');
    expect(body).not.toContain('Questions fréquentes');
  }, 30_000);

  it('renders the experiences city page in the experiences universe', async () => {
    expect((await html('/activites/marrakech')).universe).toBe('exp');
  }, 30_000);

  it('refuses a URL that redirects', async () => {
    await expect(html('/index')).rejects.toThrow(/redirect/);
  }, 30_000);
});

describe('build-time data (Decision 115)', () => {
  it('fetches the public queries of the page’s first render, JSON-safe, with the cars of its city', async () => {
    const { data, wanted, failed } = await prefetch('/location-voiture/marrakech');
    expect(wanted).toEqual(['["config"]', '["vehicles","featured","Marrakech"]', '["vehicles","online","Marrakech"]']);
    expect(failed).toEqual([]);
    expect(data?.queries.map((q) => q.queryHash)).toEqual(wanted);
    // What the browser reads: plain JSON, no session or dated search.
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
  }, 30_000);

  it('renders the cars, the live numbers and an ItemList of exactly the cars shown', async () => {
    const { data } = await prefetch('/location-voiture/marrakech');
    const online = data?.queries.find((q) => q.queryKey[1] === 'online')?.state.data as {
      vehicles: { name: string; pricePerDay: number }[];
      agencies: number;
    };
    const { body } = await html('/location-voiture/marrakech', 'fr', data);
    const cheapest = Math.round(online.vehicles[0]?.pricePerDay ?? 0);
    expect(body).toContain(`${online.vehicles.length} voitures`);
    expect(body).toMatch(new RegExp(`dès ${cheapest}\\u00a0MAD`));
    const ld = jsonLd(body);
    const list = ld.find((o) => o['@type'] === 'ItemList') as { itemListElement: { name: string }[] };
    expect(list.itemListElement.length).toBeGreaterThan(0);
    for (const { name } of list.itemListElement) expect(body).toContain(`>${name}</h3>`);
    // A landing page lists cars: no Product/AggregateOffer (Decision 115).
    expect(JSON.stringify(ld)).not.toMatch(/"Product"|AggregateOffer/);
  }, 30_000);

  it('renders the hub with the country’s cars', async () => {
    const { data, failed } = await prefetch('/location-voiture-maroc');
    expect(failed).toEqual([]);
    expect(data?.queries.map((q) => q.queryHash)).toContain('["vehicles","online",""]');
    expect((await html('/location-voiture-maroc', 'fr', data)).body).toMatch(/\d+ voitures/);
  }, 30_000);

  it('leaves out a query that fails: that part renders in its loading state, the build goes on', async () => {
    vi.spyOn(api.vehicles, 'online').mockRejectedValue(new Error('timeout'));
    const { data, failed } = await prefetch('/location-voiture/marrakech');
    expect(failed).toEqual(['["vehicles","online","Marrakech"]']);
    expect(data?.queries.map((q) => q.queryHash)).toEqual(['["config"]', '["vehicles","featured","Marrakech"]']);
    const { body } = await html('/location-voiture/marrakech', 'fr', data);
    expect(body).not.toMatch(/\d+ voitures/);
    // The featured cars were fetched: their ItemList is there.
    expect(jsonLd(body).some((o) => o['@type'] === 'ItemList')).toBe(true);
  }, 30_000);

  it('fetches only public queries without dates or session', () => {
    expect(isBuildQuery(['config'])).toBe(true);
    expect(isBuildQuery(['vehicles', 'online', ''])).toBe(true);
    expect(isBuildQuery(['vehicles', 'featured', 'Agadir'])).toBe(true);
    expect(isBuildQuery(['vehicles', 'categories', 'car', 'Agadir'])).toBe(true);
    expect(isBuildQuery(['session'])).toBe(false);
    expect(isBuildQuery(['favourites', 'ids'])).toBe(false);
    expect(isBuildQuery(['vehicles', 'search', {}, {}])).toBe(false);
    // One vehicle, its similar models and one experience (Decision 118); never a dated or session query of theirs.
    expect(isBuildQuery(['vehicles', 'abc123'])).toBe(true);
    expect(isBuildQuery(['vehicles', 'abc123', 'similar'])).toBe(true);
    expect(isBuildQuery(['experiences', 'one', 'pub1'])).toBe(true);
    expect(isBuildQuery(['vehicles', 'abc123', 'quote', {}, 'MAD'])).toBe(false);
    expect(isBuildQuery(['vehicles', 'abc123', 'availability', '2026-12-01', '2026-12-06', '', ''])).toBe(false);
    expect(isBuildQuery(['experiences', 'one', 'pub1', 'slots', '2026-12-01', '2026-12-05'])).toBe(false);
    expect(isBuildQuery(['experiences', { city: 'Marrakech' }])).toBe(false);
    // A city's experiences without a search, and its category chips (Decision 129); never a searched list.
    const list = { city: 'Marrakech', date: null, category: ALL_CATEGORIES, duration: '' };
    expect(isBuildQuery(['experiences', list])).toBe(true);
    expect(isBuildQuery(['experiences', 'categories', 'Marrakech'])).toBe(true);
    expect(isBuildQuery(['experiences', { ...list, date: '2026-12-01' }])).toBe(false);
    expect(isBuildQuery(['experiences', { ...list, category: 'Désert' }])).toBe(false);
    expect(isBuildQuery(['experiences', { ...list, duration: 'court' }])).toBe(false);
    expect(isBuildQuery(['experiences', { ...list, city: '' }])).toBe(false);
    expect(isBuildQuery(['experiences', { ...list, extra: 1 }])).toBe(false);
    expect(isBuildQuery(['refund', '2026-12-01', '10:00'])).toBe(false);
  });

  it('renders a city × category page with too few cars as noindex, from its build-time data', async () => {
    const real = await api.vehicles.online('Marrakech');
    const luxury = real.vehicles.slice(0, 3).map((v) => ({ ...v, category: 'Luxury' }));
    const base = real.vehicles[0];
    if (!base) throw new Error('the demo data has no car');
    const economy = Array.from({ length: 8 }, (_, i) => ({ ...base, id: `e${i}`, category: 'Economy' }));
    const fleet = { ...real, vehicles: [...luxury, ...economy] };
    vi.spyOn(api.vehicles, 'online').mockResolvedValue(fleet);
    const thin = await prefetch('/location-voiture/marrakech/luxe');
    expect((await render('/location-voiture/marrakech/luxe', 'fr', thin.data)).noindex).toBe(true);
    const fine = await prefetch('/location-voiture/marrakech/economique');
    expect((await render('/location-voiture/marrakech/economique', 'fr', fine.data)).noindex).toBe(false);
    // Without build-time data nothing changes: indexable.
    expect((await render('/location-voiture/marrakech/luxe')).noindex).toBe(false);
  }, 30_000);

  it('keeps JSON-safe data only', () => {
    expect(isJsonSafe({ a: [1, 'x', null, true, { b: undefined }] })).toBe(true);
    expect(isJsonSafe({ at: new Date() })).toBe(false);
    expect(isJsonSafe(new Map())).toBe(false);
    expect(isJsonSafe([undefined])).toBe(false);
    expect(isJsonSafe({ n: Number.NaN })).toBe(false);
    expect(isJsonSafe({ f: () => 1 })).toBe(false);
  });
});

describe('vehicle and experience pages (Decision 118)', () => {
  it('fetches the vehicle and its similar models, renders the page and reports its head', async () => {
    const path = '/listings/listing-details/clio';
    const { data, wanted, failed } = await prefetch(path);
    // The similar models are found by the second render (the first one only shows the skeleton).
    expect(wanted).toEqual(['["config"]', '["vehicles","clio"]', '["vehicles","clio","similar"]']);
    expect(failed).toEqual([]);
    expect(data?.queries.map((q) => q.queryHash)).toEqual(wanted);
    const { prelude, head, noindex } = await render(path, 'fr', data);
    const chunks: Buffer[] = [];
    for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString('utf8').replaceAll('<!-- -->', '');
    const v = await api.vehicles.get('clio');
    expect(noindex).toBe(false);
    expect(body).toMatch(/<h1 class="t-display">Renault Clio/);
    // The LCP image: React's preload hint first (moved to the head by the prerender), the image itself in the page.
    expect(body).toMatch(/^<link rel="preload"[^>]*as="image"[^>]*fetchPriority="high"/);
    expect(body).toContain(`alt="${v.name}"`);
    expect(body).toContain(`${Math.round(v.pricePerDay)}\u00a0MAD`);
    for (const rule of v.rules) expect(body).toContain(rule.replaceAll("'", '&#x27;'));
    // The vehicle's own city, whatever the default search's.
    expect(head?.title).toBe(`Location Renault Clio à ${v.city} · Cardnd`);
    expect(head?.path).toBe(path);
    const ld = [head?.jsonLd].flat() as Record<string, unknown>[];
    expect(ld.map((o) => o['@type'])).toEqual(['Product', 'BreadcrumbList']);
    expect((ld[0]?.offers as { price: string }).price).toBe(String(Math.round(v.pricePerDay)));
  }, 30_000);

  it('reports no head for a vehicle the API does not return: the page is not written', async () => {
    const path = '/listings/listing-details/gone';
    const { data, failed } = await prefetch(path);
    expect(failed).toEqual(['["vehicles","gone"]']);
    expect((await render(path, 'fr', data)).head).toBeNull();
  }, 30_000);

  it.each(['/activites/marrakech', '/activities'])(
    'ships crawlable links to every experience of the city on %s (Decision 129)',
    async (path) => {
      const list = await api.experiences.list(DEFAULT_EXPERIENCE_FILTERS);
      expect(list.length).toBeGreaterThan(0);
      const { data, failed } = await prefetch(path);
      expect(failed).toEqual([]);
      const { body } = await html(path, 'fr', data);
      for (const e of list) expect(body).toContain(`href="${detailPath(e)}"`);
    },
    30_000,
  );

  it('fetches the experience only, and renders its programme with its head', async () => {
    const e = await api.experiences.get('agafay');
    const path = `/activities/details/${e.id}`;
    const { data, failed } = await prefetch(path);
    expect(failed).toEqual([]);
    expect(data?.queries.map((q) => q.queryHash)).toEqual(['["config"]', `["experiences","one","${e.id}"]`]);
    const { head } = await render(path, 'fr', data);
    const { body } = await html(path, 'fr', data);
    expect(body).toContain(`>${e.title}</h1>`);
    expect(body).toMatch(/fetchPriority="high"/);
    expect(head?.title).toBe(`${e.title} · ${e.city} · Cardnd`);
    expect(([head?.jsonLd].flat() as Record<string, unknown>[])[0]?.['@type']).toBe('TouristTrip');
  }, 30_000);
});

describe('links in the prerendered HTML (Decision 133)', () => {
  /** Every internal href of a body, `&amp;` decoded. */
  const hrefs = (body: string) =>
    [...body.matchAll(/href="(\/[^"]*)"/g)].map((m) => (m[1] ?? '').replaceAll('&amp;', '&'));

  it('links each car of a city page by its canonical URL, without the build day’s search', async () => {
    const { data } = await prefetch('/location-voiture/rabat');
    const { body } = await html('/location-voiture/rabat', 'fr', data);
    const cars = hrefs(body).filter((h) => h.startsWith('/listings/listing-details/'));
    expect(cars.length).toBeGreaterThan(0);
    for (const h of cars) expect(h).not.toContain('?');
    // No link anywhere on the page (footer included) carries the build day's dates.
    expect(hrefs(body).filter((h) => /startDate=|returnDate=/.test(h))).toEqual([]);
  }, 30_000);

  it('points a car page’s breadcrumb to its city’s landing page and links its similar models cleanly', async () => {
    const path = '/listings/listing-details/clio';
    const { data } = await prefetch(path);
    const { prelude } = await render(path, 'fr', data);
    const chunks: Buffer[] = [];
    for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString('utf8').replaceAll('<!-- -->', '');
    const v = await api.vehicles.get('clio');
    const crumb = body.match(/<nav[^>]*aria-label="[^"]*"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '';
    expect(hrefs(crumb)[0]).toBe(`/location-voiture/${v.city.toLowerCase()}`);
    expect(hrefs(body).filter((h) => /startDate=|returnDate=/.test(h))).toEqual([]);
    for (const h of hrefs(body).filter((x) => x.startsWith('/listings/listing-details/'))) expect(h).not.toContain('?');
  }, 30_000);
});
