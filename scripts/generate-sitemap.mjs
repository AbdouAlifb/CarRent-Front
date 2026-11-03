#!/usr/bin/env node
/**
 * Sitemap of the storefront (P10, Decision 19), generated ON PURPOSE from the public API — never during
 * `npm run build` (the old postbuild step called production and failed on a staff-only endpoint, F-12).
 *
 *   node scripts/generate-sitemap.mjs --api=<API origin> [--site=https://cardnd.com] [--out=public/sitemap.xml]
 *   (or SITEMAP_API_URL / SITEMAP_SITE_URL / SITEMAP_OUT)
 *
 * Content (INVENTORY §3.18, ROUTES §5): the home and content pages, the results page, the category slugs of
 * the old sitemap (economy, standard, luxury, suv-44) plus the server's car categories, the city landing pages
 * (Decision 110: `/location-voiture/<slug>`, `/activites/<slug>`; the old `?city=` results URLs canonicalise onto them)
 * and their English URLs (Decision 112: `/en/car-rental/<slug>`, `/en/experiences/<slug>`),
 * every public car and motorbike (`GET /api/client/cars`, `/api/client/bikes`) and every published experience
 * (`GET /api/client/activities/sitemap`, canonical `/activities/:city/:slug/:publicId`) when experiences are on.
 * Blog posts are listed only once the backend serves `/api/blogs`.
 *
 * Exit code 1 when the API cannot be read (the previous file is then left untouched).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_SITE = 'https://cardnd.com';
export const LEGACY_CATEGORY_SLUGS = ['economy', 'standard', 'luxury', 'suv-44'];
/** Slugs of the city landing pages: the same as `src/features/landing/cities.ts` (held equal by sitemap.test.ts). */
export const CAR_CITY_SLUGS = ['marrakech', 'casablanca', 'rabat', 'tanger', 'fes', 'agadir'];
export const EXPERIENCE_CITY_SLUGS = ['marrakech'];
/** Their English slugs, in the same order (`en` in cities.ts). */
export const CAR_CITY_EN_SLUGS = ['marrakech', 'casablanca', 'rabat', 'tangier', 'fez', 'agadir'];
export const EXPERIENCE_CITY_EN_SLUGS = ['marrakech'];

/** Static pages, with their weight (paths identical to the current site). */
export const STATIC_PAGES = [
  { path: '/', changefreq: 'daily', priority: 1 },
  { path: '/listings/listing-grid', changefreq: 'daily', priority: 0.9 },
  { path: '/activities', changefreq: 'daily', priority: 0.8, activities: true },
  { path: '/join-us', changefreq: 'monthly', priority: 0.6 },
  { path: '/pages/aboutUs', changefreq: 'monthly', priority: 0.5 },
  { path: '/pages/faq', changefreq: 'monthly', priority: 0.5 },
  { path: '/contact-us', changefreq: 'monthly', priority: 0.5 },
  { path: '/pages/terms-condition', changefreq: 'yearly', priority: 0.3 },
  { path: '/pages/privacy-policy', changefreq: 'yearly', priority: 0.3 },
];

const day = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : undefined;
};

const xmlEscape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * Pure: the URL entries of the sitemap from what the API returned.
 * @param {{ site?: string, cars?: object[], bikes?: object[], activities?: object[], categories?: object[],
 *   blogs?: object[], activitiesEnabled?: boolean, today?: string }} input
 */
export function buildSitemap(input) {
  const site = (input.site ?? DEFAULT_SITE).replace(/\/$/, '');
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const activitiesOn = input.activitiesEnabled !== false;
  const seen = new Set();
  const out = [];
  const add = (path, extra = {}) => {
    const loc = `${site}${path}`;
    if (seen.has(loc)) return;
    seen.add(loc);
    out.push({ loc, lastmod: extra.lastmod ?? today, changefreq: extra.changefreq, priority: extra.priority });
  };

  for (const p of STATIC_PAGES) if (!p.activities || activitiesOn) add(p.path, p);

  const slugs = [
    ...LEGACY_CATEGORY_SLUGS,
    ...(input.categories ?? [])
      .filter((c) => c && (c.type === undefined || c.type === 'cars') && typeof c.slug === 'string' && c.slug)
      .map((c) => c.slug),
  ];
  for (const slug of slugs) add(`/listings/listing-grid/${encodeURIComponent(slug)}`, { changefreq: 'weekly', priority: 0.7 });
  for (const slug of CAR_CITY_SLUGS) add(`/location-voiture/${slug}`, { changefreq: 'daily', priority: 0.8 });
  for (const slug of CAR_CITY_EN_SLUGS) add(`/en/car-rental/${slug}`, { changefreq: 'daily', priority: 0.7 });
  if (activitiesOn) {
    for (const slug of EXPERIENCE_CITY_SLUGS) add(`/activites/${slug}`, { changefreq: 'daily', priority: 0.8 });
    for (const slug of EXPERIENCE_CITY_EN_SLUGS) add(`/en/experiences/${slug}`, { changefreq: 'daily', priority: 0.7 });
  }

  for (const v of [...(input.cars ?? []), ...(input.bikes ?? [])]) {
    if (!v?._id) continue;
    add(`/listings/listing-details/${encodeURIComponent(v._id)}`, {
      lastmod: day(v.updatedAt) ?? day(v.createdAt),
      changefreq: 'weekly',
      priority: 0.7,
    });
  }
  if (activitiesOn) {
    for (const a of input.activities ?? []) {
      if (!a?.publicId || !a.slug || !a.citySlug) continue;
      add(`/activities/${encodeURIComponent(a.citySlug)}/${encodeURIComponent(a.slug)}/${encodeURIComponent(a.publicId)}`, {
        lastmod: day(a.updatedAt),
        changefreq: 'weekly',
        priority: 0.7,
      });
    }
  }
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

/** Pure: the XML document. */
export function toXml(entries) {
  const urls = entries
    .map((e) =>
      [
        '  <url>',
        `    <loc>${xmlEscape(e.loc)}</loc>`,
        e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
        e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
        e.priority !== undefined ? `    <priority>${Number(e.priority).toFixed(1)}</priority>` : null,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/* ── CLI ────────────────────────────────────────────────────────────────── */

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

async function getJson(api, path, { optional = false } = {}) {
  const res = await fetch(`${api}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    if (optional) return null;
    throw new Error(`${path} → HTTP ${res.status}`);
  }
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) {
    if (optional) return null;
    throw new Error(`${path} → not JSON (${type})`);
  }
  return res.json();
}

/** Every page of a `{<key>:[], totalPages}` list. */
async function allPages(api, path, key) {
  const items = [];
  for (let page = 1; page <= 200; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const body = await getJson(api, `${path}${sep}page=${page}&limit=100`);
    const list = Array.isArray(body) ? body : (body?.[key] ?? []);
    items.push(...list);
    const total = Number(body?.totalPages) || 1;
    if (Array.isArray(body) || page >= total || list.length === 0) break;
  }
  return items;
}

async function main() {
  const api = (arg('api') ?? process.env.SITEMAP_API_URL ?? '').replace(/\/$/, '');
  const site = arg('site') ?? process.env.SITEMAP_SITE_URL ?? DEFAULT_SITE;
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const out = resolve(root, arg('out') ?? process.env.SITEMAP_OUT ?? 'public/sitemap.xml');
  if (!api) {
    console.error('generate-sitemap: give the API origin (--api=https://… or SITEMAP_API_URL).');
    process.exit(1);
  }
  const config = await getJson(api, '/api/config/platform', { optional: true });
  const activitiesEnabled = config?.activitiesEnabled !== false;
  const [cars, bikes, categories, activities, blogs] = await Promise.all([
    allPages(api, '/api/client/cars', 'cars'),
    allPages(api, '/api/client/bikes', 'bikes').catch(() => []),
    getJson(api, '/api/categories', { optional: true }),
    activitiesEnabled ? getJson(api, '/api/client/activities/sitemap', { optional: true }) : null,
    getJson(api, '/api/blogs', { optional: true }),
  ]);
  const entries = buildSitemap({
    site,
    cars,
    bikes,
    categories: Array.isArray(categories) ? categories : [],
    activities: Array.isArray(activities) ? activities : [],
    blogs: Array.isArray(blogs) ? blogs : [],
    activitiesEnabled,
  });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, toXml(entries));
  const count = (re) => entries.filter((e) => re.test(e.loc)).length;
  console.log(
    `generate-sitemap: ${entries.length} URLs → ${out} (vehicles ${count(/listing-details/)}, experiences ${count(/\/activities\/[^/]+\/[^/]+\//)}, categories ${count(/listing-grid\/[^?]/)})`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`generate-sitemap: ${e.message}`);
    process.exit(1);
  });
}
