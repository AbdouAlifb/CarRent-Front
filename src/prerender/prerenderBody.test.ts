// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StaticHead } from './heads';

interface Assets {
  css: string[];
  js: string[];
}
interface DetailReport {
  head: {
    noindex: boolean;
    title: string;
    description: string;
    path?: string;
    image?: string;
    jsonLd?: object | object[];
  } | null;
  noindex: boolean;
}
interface PrerenderModule {
  renderPage(template: string, head: StaticHead & { noindex?: boolean; image?: string }): string;
  routeAssets(manifest: object, modules: Iterable<string>, entry?: string): Assets;
  withBody(
    html: string,
    page: { path: string; body: string; universe: string; locale?: string; assets?: Assets; data?: object | null },
  ): string;
  buildNetwork(
    realFetch: (input: unknown, init?: RequestInit) => Promise<unknown>,
    options?: {
      callMs?: number;
      budgetMs?: number;
      perMinute?: number;
      now?: () => number;
      sleep?: (ms: number) => Promise<void>;
    },
  ): {
    fetch: (input: unknown, init?: RequestInit) => Promise<unknown>;
    while<T>(task: () => Promise<T>): Promise<T>;
    phase(ms: number): void;
    readonly calls: number;
  };
  detailHead(path: string, rendered: DetailReport): { head?: StaticHead & { image?: string }; skip?: string };
  pool<T, R>(items: T[], size: number, task: (item: T, i: number) => Promise<R>): Promise<R[]>;
}
// The prerender is a Node script (scripts/prerender.mjs); its rendering is pure.
const SCRIPT = '../../scripts/prerender.mjs';
const load = () => import(/* @vite-ignore */ SCRIPT) as Promise<PrerenderModule>;
const TEMPLATE = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');

/** A client build manifest: the entry, a shared chunk it imports, a page importing a shared chunk of its own. */
const MANIFEST = {
  'index.html': { file: 'assets/index-A.js', css: ['assets/index-A.css'], imports: ['_vendor-V.js'] },
  '_vendor-V.js': { file: 'assets/vendor-V.js' },
  '_Card-C.js': { file: 'assets/Card-C.js', css: ['assets/Card-C.css'], imports: ['_vendor-V.js'] },
  'src/features/landing/pages/CarCityPage.tsx': {
    file: 'assets/CarCityPage-P.js',
    css: ['assets/CarCityPage-P.css'],
    imports: ['_Card-C.js', '_vendor-V.js'],
  },
  'src/features/content/pages/FaqPage.tsx': { file: 'assets/FaqPage-F.js', imports: ['_Card-C.js'] },
};

describe('route assets of a prerendered page', () => {
  it('lists the page chunk and its imports, dependencies first, without what the entry already loads', async () => {
    const { routeAssets } = await load();
    expect(routeAssets(MANIFEST, ['src/features/landing/pages/CarCityPage.tsx'])).toEqual({
      css: ['/assets/Card-C.css', '/assets/CarCityPage-P.css'],
      js: ['/assets/Card-C.js', '/assets/CarCityPage-P.js'],
    });
  });

  it('lists a chunk shared by two modules once', async () => {
    const { routeAssets } = await load();
    const assets = routeAssets(MANIFEST, [
      'src/features/landing/pages/CarCityPage.tsx',
      'src/features/content/pages/FaqPage.tsx',
    ]);
    expect(assets.js).toEqual(['/assets/Card-C.js', '/assets/CarCityPage-P.js', '/assets/FaqPage-F.js']);
  });

  it('fails on a module the client build does not know', async () => {
    const { routeAssets } = await load();
    expect(() => routeAssets(MANIFEST, ['src/nope.tsx'])).toThrow(/no chunk/);
  });
});

describe('page document with its body', () => {
  const head: StaticHead = {
    path: '/en/car-rental/marrakech',
    title: 'Car rental in Marrakech · Cardnd',
    description: 'Cars from verified agencies.',
    locale: 'en',
  };

  it('says noindex in the static head of a page rendered as noindex (thin category page)', async () => {
    const { renderPage } = await load();
    const html = renderPage(TEMPLATE, { ...head, noindex: true });
    expect(html).toContain('<meta data-static-head name="robots" content="noindex, nofollow" />');
    expect(renderPage(TEMPLATE, head)).not.toContain('name="robots"');
  });

  it('puts the page in a marked #root, sets <html lang data-universe> and links the route files in the head', async () => {
    const { renderPage, withBody } = await load();
    const html = withBody(renderPage(TEMPLATE, head), {
      path: head.path,
      body: '<link rel="preload" as="image" href="/assets/hero.jpg" fetchPriority="high"/><div><h1>Car rental</h1></div>',
      universe: 'exp',
      locale: 'en',
      assets: { css: ['/assets/Card-C.css'], js: ['/assets/Card-C.js'] },
    });
    expect(html).toContain('<html lang="en" data-universe="exp">');
    expect(html).toContain(
      '<div id="root" data-prerendered="/en/car-rental/marrakech"><div><h1>Car rental</h1></div></div>',
    );
    const headPart = html.slice(0, html.indexOf('</head>'));
    // React's resource hint moves to the head (it is not part of the hydrated tree), then the route's files.
    expect(headPart).toContain('<link rel="preload" as="image" href="/assets/hero.jpg" fetchPriority="high"/>');
    expect(headPart.indexOf('Card-C.css')).toBeGreaterThan(headPart.indexOf('hero.jpg'));
    expect(headPart).toContain('<link rel="stylesheet" crossorigin href="/assets/Card-C.css">');
    expect(headPart).toContain('<link rel="modulepreload" crossorigin href="/assets/Card-C.js">');
    expect(html.match(/<title/g)).toHaveLength(1);
  });

  it('keeps `$` sequences of the page text as they are', async () => {
    const { renderPage, withBody } = await load();
    const html = withBody(renderPage(TEMPLATE, head), {
      path: head.path,
      body: "<p>$&amp; $' $1</p>",
      universe: 'veh',
    });
    expect(html).toContain("<p>$&amp; $' $1</p>");
  });

  it('embeds the build-time data right after #root, as JSON that no `</script>` can end', async () => {
    const { renderPage, withBody } = await load();
    const data = {
      mutations: [],
      queries: [{ queryKey: ['vehicles', 'online', ''], state: { data: '</script><b>' } }],
    };
    const html = withBody(renderPage(TEMPLATE, head), { path: head.path, body: '<div></div>', universe: 'veh', data });
    const embedded = '<script type="application/json" id="__CARDND_QUERY__">';
    expect(html).toContain(`<div id="root" data-prerendered="${head.path}"><div></div></div>${embedded}`);
    const start = html.indexOf(embedded) + embedded.length;
    const json = html.slice(start, html.indexOf('</script>', start));
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual(data);
    // No data, no element.
    const bare = withBody(renderPage(TEMPLATE, head), { path: head.path, body: '<div></div>', universe: 'veh' });
    expect(bare).not.toContain('__CARDND_QUERY__');
  });
});

describe('network of the build (build-time data)', () => {
  const CONFIG_URL = 'https://api.cardnd.com/api/config/platform';

  it('is closed while pages render, open for a page’s data', async () => {
    const net = (await load()).buildNetwork(() => Promise.resolve('ok'));
    expect(() => net.fetch(CONFIG_URL)).toThrow(/no network/);
    await expect(net.while(() => net.fetch(CONFIG_URL))).resolves.toBe('ok');
    expect(() => net.fetch(CONFIG_URL)).toThrow(/no network/);
  });

  it('sends GET only, each call with a timeout', async () => {
    const seen: RequestInit[] = [];
    const net = (await load()).buildNetwork((_input, init) => {
      seen.push(init ?? {});
      return Promise.resolve('ok');
    });
    await net.while(async () => {
      await expect(net.fetch(CONFIG_URL, { method: 'POST' })).rejects.toThrow(/GET only/);
      await net.fetch(CONFIG_URL);
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('sends nothing once the build’s time budget is spent', async () => {
    let t = 0;
    const net = (await load()).buildNetwork(() => Promise.resolve('ok'), { budgetMs: 60_000, now: () => t });
    await net.while(async () => {
      await expect(net.fetch(CONFIG_URL)).resolves.toBe('ok');
      t = 60_000;
      await expect(net.fetch(CONFIG_URL)).rejects.toThrow(/budget/);
    });
  });

  it('sends at most `perMinute` calls in any minute, the next ones waiting their turn', async () => {
    let t = 0;
    const waits: number[] = [];
    const net = (await load()).buildNetwork(() => Promise.resolve('ok'), {
      budgetMs: 600_000,
      perMinute: 2,
      now: () => t,
      // The clock moves by the wait: no real time passes.
      sleep: (ms) => {
        waits.push(ms);
        t += ms;
        return Promise.resolve();
      },
    });
    await net.while(async () => {
      await net.fetch(CONFIG_URL);
      t = 10_000;
      await net.fetch(CONFIG_URL);
      await net.fetch(CONFIG_URL);
    });
    expect(waits).toEqual([50_000]);
    expect(t).toBe(60_000);
    expect(net.calls).toBe(3);
  });

  it('gives the vehicle and experience pages a budget of their own', async () => {
    let t = 0;
    const net = (await load()).buildNetwork(() => Promise.resolve('ok'), { budgetMs: 60_000, now: () => t });
    await net.while(async () => {
      await net.fetch(CONFIG_URL);
      t = 60_000;
      await expect(net.fetch(CONFIG_URL)).rejects.toThrow(/budget/);
      net.phase(120_000);
      await expect(net.fetch(CONFIG_URL)).resolves.toBe('ok');
      t = 179_999;
      await expect(net.fetch(CONFIG_URL)).resolves.toBe('ok');
      t = 180_000;
      await expect(net.fetch(CONFIG_URL)).rejects.toThrow(/budget/);
    });
  });
});

describe('vehicle and experience pages (Decision 118)', () => {
  const path = '/listings/listing-details/6a1b';
  const reported = {
    noindex: false,
    title: 'Location Dacia Logan à Rabat · Cardnd',
    description: 'Dacia Logan 2024 à Rabat : 5 places, manuelle, dès 250 MAD par jour.',
    path,
    image: 'https://api.cardnd.com/uploads/logan.png',
    jsonLd: [{ '@type': 'Product', name: 'Dacia Logan 2024' }, { '@type': 'BreadcrumbList' }],
  };

  it('takes the head the page’s <Seo> reported: title, description, canonical, share image, JSON-LD', async () => {
    const { detailHead, renderPage } = await load();
    const { head, skip } = detailHead(path, { head: reported, noindex: false });
    expect(skip).toBeUndefined();
    if (!head) throw new Error('no head');
    const html = renderPage(TEMPLATE, head);
    expect(html).toContain('<title data-static-head>Location Dacia Logan à Rabat · Cardnd</title>');
    expect(html).toContain(`<link data-static-head rel="canonical" href="https://cardnd.com${path}" />`);
    expect(html).toContain(
      '<meta data-static-head property="og:image" content="https://api.cardnd.com/uploads/logan.png" />',
    );
    expect(html).not.toContain('name="robots"');
    const ld = /<script data-static-head type="application\/ld\+json">(.*?)<\/script>/.exec(html)?.[1] ?? 'null';
    expect(JSON.parse(ld)).toEqual(reported.jsonLd);
    // One JSON-LD object stays an object; a same-site image is made absolute.
    const single = detailHead(path, {
      head: { ...reported, image: '/uploads/x.png', jsonLd: { '@type': 'TouristTrip' } },
      noindex: false,
    });
    const one = renderPage(TEMPLATE, single.head ?? head);
    expect(one).toContain('<script data-static-head type="application/ld+json">{"@type":"TouristTrip"}</script>');
    expect(one).toContain('content="https://cardnd.com/uploads/x.png"');
  });

  it('writes no page without data, for a gone or failed record, or for another canonical', async () => {
    const { detailHead } = await load();
    expect(detailHead(path, { head: null, noindex: false }).skip).toBe('no data');
    expect(detailHead(path, { head: { ...reported, noindex: true, path: undefined }, noindex: true }).skip).toBe(
      'noindex',
    );
    expect(
      detailHead(path, { head: { ...reported, path: '/listings/listing-details/other' }, noindex: false }).skip,
    ).toBe('canonical /listings/listing-details/other');
  });

  it('fetches a few pages at a time, results in order', async () => {
    const { pool } = await load();
    let running = 0;
    let most = 0;
    const out = await pool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running++;
      most = Math.max(most, running);
      // Later items finish sooner (fewer turns), so the results must come back by position, not by completion.
      for (let turn = 0; turn < 8 - n; turn++) await Promise.resolve();
      running--;
      return n * 10;
    });
    expect(out).toEqual([10, 20, 30, 40, 50, 60, 70]);
    expect(most).toBe(3);
    expect(await pool([], 3, async () => 1)).toEqual([]);
  });
});
