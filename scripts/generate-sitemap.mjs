#!/usr/bin/env node
/**
 * Sitemap of the storefront (P10, Decisions 19, 114), written at every build after the prerender:
 *
 *   node scripts/generate-sitemap.mjs [--out=build/sitemap.xml] [--api=<API origin>] [--site=https://cardnd.com]
 *   (or SITEMAP_OUT / SITEMAP_API_URL, else REACT_APP_BASE_URL / SITEMAP_SITE_URL)
 *
 * Content:
 * - the home page (the results page is not listed: without a query it canonicalises to a city landing page);
 * - every page of `src/prerender/heads.ts` (loaded through Vite, like `prerender.mjs`): the landing pages of
 *   `src/features/landing/cities.ts` (hub, cities, airports, city × category, experiences) in French and English with
 *   their `hreflang` alternates (Decision 112), `/activities`, `/join-us` and the content pages; not the pages the
 *   prerender marked `noindex` next to the sitemap (`indexable`: thin city × category pages, Decision 115);
 * - from the public API: every public car and motorbike (`GET /api/client/cars`, `/api/client/bikes`) and every
 *   published experience (`GET /api/client/activities/sitemap`, canonical `/activities/:city/:slug/:publicId`) when
 *   experiences are on; blog posts only once the backend serves `/api/blogs`.
 * The old category URLs (`/listings/listing-grid/<slug>`) are no longer listed: they redirect or canonicalise to the
 * city × category pages (Decision 114).
 *
 * Never fails the build because of the API: without an API origin, or when it is unreachable or slow (10 s per call,
 * 30 s in all, `catalogue.mjs`), the sitemap holds the static and landing pages only and the script exits 0 with a
 * warning.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detailPages, fetchCatalogue } from './catalogue.mjs';

export const DEFAULT_SITE = 'https://cardnd.com';

/** Pages that have no static head (the home is the catch-all `index.html`). */
export const STATIC_PAGES = [{ path: '/', changefreq: 'daily', priority: 1 }];

/** Weight of a page of the static heads, from its URL. */
export function pageWeight(path) {
  const en = path.startsWith('/en/');
  const depth = path.split('/').filter(Boolean).length - (en ? 1 : 0);
  if (path === '/location-voiture-maroc' || path === '/en/car-rental/morocco')
    return { changefreq: 'daily', priority: en ? 0.8 : 0.9 };
  if (/^\/(location-voiture|activites|en\/car-rental|en\/experiences)\//.test(path))
    return { changefreq: 'daily', priority: Math.round(((depth <= 2 ? 0.8 : 0.7) - (en ? 0.1 : 0)) * 10) / 10 };
  if (path === '/activities') return { changefreq: 'daily', priority: 0.8 };
  if (/^\/pages\/(terms|privacy)/.test(path)) return { changefreq: 'yearly', priority: 0.3 };
  return { changefreq: 'monthly', priority: 0.5 };
}

const day = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : undefined;
};

const xmlEscape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * Pure: the URL entries of the sitemap. `lastmod` only from a real date of the record (vehicles, experiences, posts):
 * the static and landing pages have none (a build date on every deploy would make Google ignore `lastmod` site-wide).
 * @param {{ site?: string, pages?: { path: string, alternates?: { fr: string, en: string }, activities?: boolean, canonical?: string }[],
 *   cars?: object[], bikes?: object[], activities?: object[], blogs?: object[], activitiesEnabled?: boolean }} input
 *   `pages`: the static heads (`staticHeads()`) the build prerendered as indexable.
 */
export function buildSitemap(input) {
  const site = (input.site ?? DEFAULT_SITE).replace(/\/$/, '');
  const activitiesOn = input.activitiesEnabled !== false;
  const seen = new Set();
  const out = [];
  const add = (path, extra = {}) => {
    const loc = `${site}${path}`;
    if (seen.has(loc)) return;
    seen.add(loc);
    out.push({
      loc,
      lastmod: extra.lastmod,
      changefreq: extra.changefreq,
      priority: extra.priority,
      alternates: extra.alternates && { fr: `${site}${extra.alternates.fr}`, en: `${site}${extra.alternates.en}` },
    });
  };

  for (const p of STATIC_PAGES) add(p.path, p);
  for (const p of input.pages ?? [])
    // A page whose canonical is another URL is not listed (Decision 131).
    if ((!p.activities || activitiesOn) && (!p.canonical || p.canonical === p.path))
      add(p.path, { ...pageWeight(p.path), alternates: p.alternates });

  for (const p of detailPages({ ...input, activitiesEnabled: activitiesOn }))
    add(p.path, { lastmod: day(p.updatedAt) ?? day(p.createdAt), changefreq: 'weekly', priority: 0.6 });
  const posts = (input.blogs ?? []).filter((b) => b?._id);
  if (posts.length) {
    add('/blog', { changefreq: 'weekly', priority: 0.5 });
    for (const b of posts)
      add(`/blog/blog-details/${encodeURIComponent(b._id)}`, {
        lastmod: day(b.customUpdatedAt) ?? day(b.updatedAt) ?? day(b.createdAt),
        changefreq: 'monthly',
        priority: 0.4,
      });
  }
  return out;
}

/** Pure: the XML document (`hreflang` alternates as `xhtml:link` after the sitemap fields, as sitemap.xsd orders them). */
export function toXml(entries) {
  const link = (lang, href) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${xmlEscape(href)}"/>`;
  const urls = entries
    .map((e) =>
      [
        '  <url>',
        `    <loc>${xmlEscape(e.loc)}</loc>`,
        e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
        e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
        e.priority !== undefined ? `    <priority>${Number(e.priority).toFixed(1)}</priority>` : null,
        ...(e.alternates
          ? [link('fr', e.alternates.fr), link('en', e.alternates.en), link('x-default', e.alternates.fr)]
          : []),
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

/* ── CLI ────────────────────────────────────────────────────────────────── */

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

/**
 * Is a page of the static heads indexable in the build next to the sitemap (`dist`)? A page the prerender marked
 * `noindex` (a city × category page with too few cars in the build-time data, Decision 115) is left out. A page with
 * no prerendered file (sitemap written on its own, outside a build) counts as indexable.
 */
export function indexable(dist, path) {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const file = [join(dist, `${clean}.html`), join(dist, clean, 'index.html')].find((f) => existsSync(f));
  if (!file) return true;
  return !/<meta\b[^>]*name="robots"[^>]*content="noindex/.test(readFileSync(file, 'utf8'));
}

/** The static heads, computed by the app's own code (Vite SSR module loader, no network). */
async function loadPages(root) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { staticHeads } = await vite.ssrLoadModule('/src/prerender/heads.ts');
    return staticHeads().map((h) => ({
      path: h.path,
      alternates: h.alternates,
      activities: h.activities,
      canonical: h.canonical,
    }));
  } finally {
    await vite.close();
  }
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const api = (arg('api') ?? process.env.SITEMAP_API_URL ?? process.env.REACT_APP_BASE_URL ?? '').replace(/\/$/, '');
  const site = arg('site') ?? process.env.SITEMAP_SITE_URL ?? DEFAULT_SITE;
  const out = resolve(root, arg('out') ?? process.env.SITEMAP_OUT ?? 'public/sitemap.xml');
  const pages = (await loadPages(root)).filter((p) => indexable(dirname(out), p.path));
  let data = {};
  if (!api)
    console.warn('generate-sitemap: no API origin (--api, SITEMAP_API_URL or REACT_APP_BASE_URL): static pages only.');
  else
    data = await fetchCatalogue(api).catch((e) => {
      console.warn(`generate-sitemap: API unreachable (${e.message}): static pages only.`);
      return {};
    });
  const entries = buildSitemap({ site, pages, ...data });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, toXml(entries));
  const count = (re) => entries.filter((e) => re.test(e.loc)).length;
  console.log(
    `generate-sitemap: ${entries.length} URLs → ${out} (landing ${count(/\/(location-voiture|activites|en)\b/)}, vehicles ${count(/listing-details/)}, experiences ${count(/\/activities\/[^/]+\/[^/]+\//)})`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`generate-sitemap: ${e.message}`);
    process.exit(1);
  });
}
