// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StaticHead } from './heads';

interface Assets {
  css: string[];
  js: string[];
}
interface PrerenderModule {
  renderPage(template: string, head: StaticHead & { noindex?: boolean }): string;
  routeAssets(manifest: object, modules: Iterable<string>, entry?: string): Assets;
  withBody(
    html: string,
    page: { path: string; body: string; universe: string; locale?: string; assets?: Assets; data?: object | null },
  ): string;
  buildNetwork(
    realFetch: (input: unknown, init?: RequestInit) => Promise<unknown>,
    options?: { callMs?: number; budgetMs?: number; now?: () => number },
  ): {
    fetch: (input: unknown, init?: RequestInit) => Promise<unknown>;
    while<T>(task: () => Promise<T>): Promise<T>;
  };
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
});
