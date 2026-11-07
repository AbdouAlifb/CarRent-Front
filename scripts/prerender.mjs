#!/usr/bin/env node
/**
 * Prerendered pages (Decision 109, body since T-20261107-seo-plan), run by the `build` script after the client build
 * (`vite build`) and the server build (`vite build --ssr src/entry-server.tsx` → `dist/ssr/`):
 *
 *   node scripts/prerender.mjs [--dist=build] [--layout=html|dir|both] [--ssr=dist/ssr/entry-server.js] [--home]
 *
 * For every page of `src/prerender/heads.ts` (landing pages in French and English, experiences hub, partner and
 * content pages) it copies `build/index.html` with:
 * - that page's head: title, description, canonical, `hreflang` (landing pages, Decision 112), Open Graph and JSON-LD
 *   in place of the generic `data-static-head` tags;
 * - `<html lang data-universe>` of the page;
 * - the page itself in `#root`, rendered by `src/entry-server.tsx` with the app's routes, and marked
 *   `data-prerendered="<path>"` (`src/main.tsx` hydrates it; it renders on the client when the marker is absent or
 *   names another URL);
 * - its build-time data (Decision 115) right after `#root`: `<script type="application/json" id="__CARDND_QUERY__">`,
 *   the query cache the page was rendered with (`src/app/buildData.ts`);
 * - the stylesheets and JS chunks of the page's routes (`<link rel="stylesheet">`, `modulepreload`), from the client
 *   build's manifest, after the entry's own: the page is styled at first paint and its code loads in parallel.
 * It writes it as `build/<path>.html` (layout `html`, the default) and/or `build/<path>/index.html` (`dir`; App
 * Platform serves `/x` from either without a redirect).
 *
 * The home page (`/`) is `build/index.html`, which is also the catch-all of every other URL on the host: it must stay
 * the empty app shell (no page body, no canonical) for as long as the host's catch-all document is `index.html`. So
 * `build/app.html`, a byte copy of the empty shell, is always written, and the home page is prerendered into
 * `index.html` only with `--home` (or `PRERENDER_HOME=1`), once the host's catch-all document is `app.html`.
 *
 * Build-time data (Decision 115, amends F-12): before each page is rendered, the public queries its first render uses
 * (platform config, categories, the cars of its city or of the country) are fetched through the app's `Api` from
 * `REACT_APP_BASE_URL`: GET only, 5 s per call, 60 s for the whole build. Whatever fails or comes too late, the page
 * renders without that data (its loading state, as in the browser before its data arrives) and the build goes on;
 * the summary prints how many pages have their data. The home page is prerendered without data: its car images would
 * then download with the hero image, its LCP (lab: 4.0 → 6.1 s). No network while a page renders. A page that does
 * not render (redirect, unknown slug, route or render error) fails the build. `build/.vite/` (the manifest, which
 * lists source file names) is deleted once used.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE = 'https://cardnd.com';

const attr = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** JSON inside <script>: no `</script>` can close it early. */
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

/**
 * Pure: the head tags of one page, each marked `data-static-head` so `<Seo>` replaces them. `head.noindex`: the page
 * rendered `<Seo noindex>` with its build-time data (a city × category page with too few cars).
 */
export function headTags(head) {
  const url = `${SITE}${head.path}`;
  const tags = [
    `<title data-static-head>${text(head.title)}</title>`,
    `<meta data-static-head name="description" content="${attr(head.description)}" />`,
    ...(head.noindex ? ['<meta data-static-head name="robots" content="noindex, nofollow" />'] : []),
    `<link data-static-head rel="canonical" href="${attr(url)}" />`,
    // Landing pages (Decision 112): reciprocal hreflang, French as x-default.
    ...(head.alternates
      ? [
          ['fr', head.alternates.fr],
          ['en', head.alternates.en],
          ['x-default', head.alternates.fr],
        ].map(
          ([lang, path]) =>
            `<link data-static-head rel="alternate" hreflang="${lang}" href="${attr(`${SITE}${path}`)}" />`,
        )
      : []),
    `<meta data-static-head property="og:type" content="website" />`,
    `<meta data-static-head property="og:title" content="${attr(head.title)}" />`,
    `<meta data-static-head property="og:description" content="${attr(head.description)}" />`,
    `<meta data-static-head property="og:url" content="${attr(url)}" />`,
    `<meta data-static-head property="og:image" content="${SITE}/og-cardnd.jpg" />`,
    `<meta data-static-head property="og:site_name" content="Cardnd" />`,
    `<meta data-static-head property="og:locale" content="${head.locale === 'en' ? 'en_GB' : 'fr_MA'}" />`,
    `<meta data-static-head name="twitter:card" content="summary_large_image" />`,
  ];
  if (head.jsonLd?.length)
    tags.push(
      `<script data-static-head type="application/ld+json">${json(head.jsonLd.length === 1 ? head.jsonLd[0] : head.jsonLd)}</script>`,
    );
  return tags;
}

/** One static head tag of the template, on its own line (with a closing tag for title and script). */
const STATIC_TAG =
  /^[ \t]*<(title|meta|link|script)\b[^>]*\bdata-static-head\b[^>]*>(?:[^<]*<\/(?:title|script)>)?[ \t]*\r?\n?/gm;

/**
 * Pure: `index.html` with its static head replaced by the page's, and `<html lang>` set to the page's language.
 * Throws if the template has none.
 */
export function renderPage(template, head) {
  const first = template.search(STATIC_TAG);
  if (first < 0) throw new Error('index.html has no data-static-head tags');
  const indent = /^[ \t]*/.exec(template.slice(first))[0];
  const stripped = template.replace(STATIC_TAG, '');
  const block = headTags(head)
    .map((t) => `${indent}${t}\n`)
    .join('');
  const html = `${stripped.slice(0, first)}${block}${stripped.slice(first)}`;
  return head.locale === 'en' ? html.replace(/<html lang="fr"/, '<html lang="en"') : html;
}

/** Output files of a page path for a layout. */
export function outputFiles(path, layout = 'html') {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const files = [];
  if (layout !== 'html') files.push(`${clean}/index.html`);
  if (layout !== 'dir') files.push(`${clean}.html`);
  return files;
}

/**
 * Pure: the CSS and JS files (`/assets/…`) of the source modules a page's routes loaded (manifest keys such as
 * `src/features/landing/pages/CarCityPage.tsx`), with the chunks they import first, in load order. Files the entry
 * already loads (its chunk, its imports, its CSS: in the template) are left out.
 */
export function routeAssets(manifest, modules, entry = 'index.html') {
  const base = new Set();
  const visitBase = (key) => {
    const chunk = manifest[key];
    if (!chunk || base.has(chunk.file)) return;
    base.add(chunk.file);
    for (const css of chunk.css ?? []) base.add(css);
    for (const imp of chunk.imports ?? []) visitBase(imp);
  };
  if (!manifest[entry]) throw new Error(`the manifest has no entry ${entry}`);
  visitBase(entry);

  const css = [];
  const js = [];
  const seen = new Set();
  const visit = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) throw new Error(`the manifest has no chunk for ${key}`);
    for (const imp of chunk.imports ?? []) visit(imp);
    for (const file of chunk.css ?? []) if (!base.has(file) && !css.includes(file)) css.push(file);
    if (!base.has(chunk.file) && !js.includes(chunk.file)) js.push(chunk.file);
  };
  for (const key of modules) visit(key);
  return { css: css.map((f) => `/${f}`), js: js.map((f) => `/${f}`) };
}

const ROOT_TAG = '<div id="root"></div>';
/** Resource hints React writes before the page when it renders a fragment (`<link rel="preload" as="image">`…). */
const LEADING_LINKS = /^(?:<link\b[^>]*>)+/;

/**
 * Pure: a page document (`renderPage`'s output) with the rendered page in `#root`, its build-time data (`data`, a
 * dehydrated query cache, or null) right after it, `<html lang data-universe>` of the page, and in the head: the
 * resource hints React wrote before the page (they belong to the head, and are not part of the tree the browser
 * hydrates), then the route's stylesheets and chunks.
 */
export function withBody(html, { path, body, universe, locale = 'fr', assets = { css: [], js: [] }, data = null }) {
  if (!html.includes(ROOT_TAG)) throw new Error(`the template has no ${ROOT_TAG}`);
  if (!/<html\b[^>]*>/.test(html)) throw new Error('the template has no <html> tag');
  if (!html.includes('</head>')) throw new Error('the template has no </head>');
  const hints = LEADING_LINKS.exec(body)?.[0] ?? '';
  const page = body.slice(hints.length);
  const links = [
    ...(hints.match(/<link\b[^>]*>/g) ?? []).map((tag) => `    ${tag}\n`),
    ...assets.css.map((href) => `    <link rel="stylesheet" crossorigin href="${attr(href)}">\n`),
    ...assets.js.map((href) => `    <link rel="modulepreload" crossorigin href="${attr(href)}">\n`),
  ].join('');
  const embedded = data ? `<script type="application/json" id="${BUILD_DATA_ID}">${json(data)}</script>` : '';
  return html
    .replace(/<html\b[^>]*>/, `<html lang="${attr(locale)}" data-universe="${attr(universe)}">`)
    .replace('</head>', () => `${links}  </head>`)
    .replace(ROOT_TAG, () => `<div id="root" data-prerendered="${attr(path)}">${page}</div>${embedded}`);
}

/** `src/app/buildData.ts`. */
export const BUILD_DATA_ID = '__CARDND_QUERY__';

/**
 * The build's `fetch` (Decision 115): closed while pages render; while open (a page's build-time data), GET only,
 * each call aborted after `callMs` and none sent once `budgetMs` of the build have passed since the first one.
 */
export function buildNetwork(realFetch, { callMs = 5_000, budgetMs = 60_000, now = Date.now } = {}) {
  let open = false;
  let deadline = null;
  const fetch = (input, init = {}) => {
    if (!open) throw new Error('prerender: no network while a page renders');
    const method = String(init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (method !== 'GET')
      return Promise.reject(new Error(`prerender: ${method} refused (build-time data is GET only)`));
    deadline ??= now() + budgetMs;
    const left = deadline - now();
    if (left <= 0) return Promise.reject(new Error('prerender: the build-time data time budget is spent'));
    const timeout = AbortSignal.timeout(Math.min(callMs, left));
    return realFetch(input, { ...init, signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
  };
  return {
    fetch,
    async while(task) {
      open = true;
      try {
        return await task();
      } finally {
        open = false;
      }
    },
  };
}

/* ── CLI ────────────────────────────────────────────────────────────────── */

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

async function streamText(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = resolve(root, arg('dist') ?? 'build');
  const layout = arg('layout') ?? process.env.PRERENDER_LAYOUT ?? 'html';
  const home = process.argv.includes('--home') || process.env.PRERENDER_HOME === '1';
  const ssr = resolve(root, arg('ssr') ?? 'dist/ssr/entry-server.js');
  const manifestFile = join(dist, '.vite/manifest.json');
  if (!existsSync(ssr)) throw new Error(`${ssr} is missing: run \`vite build --ssr src/entry-server.tsx\` first`);
  if (!existsSync(manifestFile)) throw new Error(`${manifestFile} is missing: the client build needs build.manifest`);
  const network = buildNetwork(globalThis.fetch.bind(globalThis));
  globalThis.fetch = network.fetch;
  const loaded = new Set();
  globalThis.__cardndRouteModule = (id) => loaded.add(id);
  const { staticHeads, homeHead, prefetch, render } = await import(pathToFileURL(ssr).href);
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const template = readFileSync(join(dist, 'index.html'), 'utf8');
  // Before any page is rendered: each render sets the page language of the shared store.
  const heads = staticHeads().filter((h) => h.path !== '/');
  const homePage = homeHead();

  const stats = { pages: 0, withData: 0, partial: 0, failed: new Map() };
  const page = async (head, { withData = true } = {}) => {
    const locale = head.locale ?? 'fr';
    loaded.clear();
    const { data, wanted, failed } = withData
      ? await network.while(() => prefetch(head.path, locale))
      : { data: null, wanted: [], failed: [] };
    if (withData) stats.pages++;
    if (wanted.length && !failed.length) stats.withData++;
    else if (data) stats.partial++;
    for (const key of failed) stats.failed.set(key, (stats.failed.get(key) ?? 0) + 1);
    const { prelude, universe, noindex } = await render(head.path, locale, data);
    const body = await streamText(prelude);
    if (!body.trim()) throw new Error(`${head.path}: rendered nothing`);
    return withBody(renderPage(template, { ...head, noindex }), {
      path: head.path,
      body,
      universe,
      locale,
      assets: routeAssets(manifest, loaded),
      data,
    });
  };
  const write = (file, html) => {
    const out = join(dist, file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
  };

  // The empty shell under a second name, for the host's catch-all (see the header).
  copyFileSync(join(dist, 'index.html'), join(dist, 'app.html'));
  let count = 0;
  for (const head of heads) {
    const html = await page(head);
    for (const file of outputFiles(head.path, layout)) write(file, html);
    count++;
  }
  if (home) {
    write('index.html', await page(homePage, { withData: false }));
    count++;
  }
  rmSync(join(dist, '.vite'), { recursive: true, force: true });
  console.log(
    `prerender: ${count} pages (${layout}) → ${dist}; home ${home ? 'prerendered in index.html' : 'not prerendered (index.html is the empty shell)'}; app.html = empty shell`,
  );
  const missing = [...stats.failed].map(([key, n]) => `${key} ×${n}`).join(', ');
  console.log(
    `prerender: build-time data on ${stats.withData}/${stats.pages} pages${stats.partial ? ` (${stats.partial} partial)` : ''}${missing ? `; not fetched: ${missing}` : ''}`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`prerender: ${e.stack ?? e.message}`);
    process.exit(1);
  });
}
