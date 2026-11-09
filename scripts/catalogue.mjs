/**
 * The public catalogue the build reads from the API (Decisions 114 g and 118): every public car and motorbike
 * (`GET /api/client/cars`, `/api/client/bikes`, all pages), every published experience
 * (`GET /api/client/activities/sitemap`) when experiences are on, and the blog posts once the backend serves them.
 * Used by `generate-sitemap.mjs` (the sitemap's URLs) and `prerender.mjs` (the vehicle and experience pages it
 * prerenders), with the same rules: GET only, 10 s per call, 30 s in all; a caller that cannot read it goes on
 * without it (never fails the build).
 */

export const CALL_TIMEOUT_MS = 10_000;
export const TOTAL_TIMEOUT_MS = 30_000;

/** Canonical path of a vehicle page (`paths.vehicle`). */
export const vehiclePath = (id) => `/listings/listing-details/${encodeURIComponent(id)}`;

/** Canonical path of an experience page (`/activities/:city/:slug/:publicId`, the mapper's `publicPath`). */
export const experiencePath = (a) =>
  `/activities/${encodeURIComponent(a.citySlug)}/${encodeURIComponent(a.slug)}/${encodeURIComponent(a.publicId)}`;

/**
 * Pure: the vehicle and experience pages of a catalogue (`fetchCatalogue`'s result), each once, cars then bikes then
 * experiences (none while experiences are off), with the record's dates (the sitemap's `lastmod`). A record without
 * the fields of its URL is left out.
 * @returns {{ path: string, kind: 'vehicle' | 'experience', updatedAt?: string, createdAt?: string }[]}
 */
export function detailPages({ cars = [], bikes = [], activities = [], activitiesEnabled = true } = {}) {
  const seen = new Set();
  const out = [];
  const add = (path, kind, record) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ path, kind, updatedAt: record.updatedAt, createdAt: record.createdAt });
  };
  for (const v of [...(cars ?? []), ...(bikes ?? [])]) if (v?._id) add(vehiclePath(v._id), 'vehicle', v);
  if (activitiesEnabled)
    for (const a of activities ?? []) if (a?.publicId && a.slug && a.citySlug) add(experiencePath(a), 'experience', a);
  return out;
}

async function getJson(fetch, api, path, signal, { optional = false } = {}) {
  const res = await fetch(`${api}${path}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(CALL_TIMEOUT_MS)]),
  });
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
async function allPages(fetch, api, path, key, signal) {
  const items = [];
  for (let page = 1; page <= 200; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const body = await getJson(fetch, api, `${path}${sep}page=${page}&limit=100`, signal);
    const list = Array.isArray(body) ? body : (body?.[key] ?? []);
    items.push(...list);
    const total = Number(body?.totalPages) || 1;
    if (Array.isArray(body) || page >= total || list.length === 0) break;
  }
  return items;
}

/**
 * The catalogue at `api` (an origin, no trailing slash); throws when the cars cannot be read. `fetch`: the one to
 * use (the prerender passes the real one, its own is closed outside a page's data).
 */
export async function fetchCatalogue(api, { fetch = globalThis.fetch } = {}) {
  const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
  // Optional calls: a timeout or network error counts as no answer (never drops the cars).
  const config = await getJson(fetch, api, '/api/config/platform', signal, { optional: true }).catch(() => null);
  const activitiesEnabled = config?.activitiesEnabled !== false;
  const [cars, bikes, activities, blogs] = await Promise.all([
    allPages(fetch, api, '/api/client/cars', 'cars', signal),
    allPages(fetch, api, '/api/client/bikes', 'bikes', signal).catch(() => []),
    activitiesEnabled
      ? getJson(fetch, api, '/api/client/activities/sitemap', signal, { optional: true }).catch(() => null)
      : null,
    getJson(fetch, api, '/api/blogs', signal, { optional: true }).catch(() => null),
  ]);
  return {
    cars,
    bikes,
    activities: Array.isArray(activities) ? activities : [],
    blogs: Array.isArray(blogs) ? blogs : [],
    activitiesEnabled,
  };
}
