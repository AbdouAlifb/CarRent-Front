/*
 * Build-time render of the indexable public pages (`scripts/prerender.mjs`), built with `vite build --ssr`.
 *
 * Each page is rendered at its URL with the app's own routes, a static router and a query cache holding its
 * build-time data (`prefetch`, Decision 115): the public queries its first render uses, or none when the API did
 * not answer (data-dependent parts are then in their loading state, as in the browser before its data arrives).
 * `src/main.tsx` puts the same data in the browser's cache and hydrates that HTML. Rules that keep both renders equal:
 * - the page language comes from the page (`setPageLocale`), never from storage;
 * - values only the browser knows (storage, user agent, today's date) are read once `useHydrated()` is true;
 * - `<Seo>` renders nothing here: the head comes from `src/prerender/heads.ts`, or (vehicle and experience pages,
 *   Decision 118) from what the page's `<Seo>` reports while rendering (`RenderedPage.head`);
 * - the page is rendered from the build-time data after a JSON round trip: exactly what the browser reads.
 */
import {
  dehydrate,
  QueryClientProvider,
  type DehydratedState,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { StrictMode } from 'react';
import { prerenderToNodeStream, type PrerenderToNodeStreamResult } from 'react-dom/static';
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type DataRouter,
  type StaticHandlerContext,
} from 'react-router';
import { hydrateBuildData } from '@/app/buildData';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { createQueryClient } from '@/app/queryClient';
import { routes } from '@/app/router';
import type { ShellHandle } from '@/app/shell/shellConfig';
import { SeoReport, type SeoHeadReport } from '@/components/seo/seoReport';
import { setPageLocale, type Locale } from '@/i18n';
import { apiBaseUrl, dataSource } from '@/services';
import type { ExperienceFilters } from '@/services/domain';

export { staticHeads } from '@/prerender/heads';
export { homeHead } from '@/prerender/homeHead';

/** The API the build reads its data from (an origin), or null: a demo-data build (no vehicle or experience page). */
export const buildApiOrigin = (): string | null => (dataSource === 'http' ? apiBaseUrl() || null : null);

declare global {
  /** Set by `scripts/prerender.mjs`; called before each lazy page chunk is imported (see `vite.config.ts`). */
  var __cardndRouteModule: ((id: string) => void) | undefined;
}

export interface RenderedPage {
  /** The HTML of `#root` (a Node readable stream of UTF-8 bytes). */
  prelude: PrerenderToNodeStreamResult['prelude'];
  /** `data-universe` of `<html>`, as the shell sets it in the browser. */
  universe: ShellHandle['universe'];
  /**
   * The page's `<Seo noindex>`, as rendered with its build-time data (a city × category page with too few cars): the
   * static head then says `noindex` too, and the sitemap leaves the page out.
   */
  noindex: boolean;
  /** What the page's `<Seo>` rendered (the last one), or null: none (loading state, page without `<Seo>`). */
  head: SeoHeadReport | null;
}

export interface PageData {
  /** The query cache to render the page with and to embed in it (JSON-safe), or null: render without data. */
  data: DehydratedState | null;
  /** The keys of the public queries the page's first render uses, and of those that could not be fetched. */
  wanted: string[];
  failed: string[];
  /** Why each of `failed` was not fetched (its error, or « not JSON-safe »), for the build log. */
  reasons: string[];
}

const ORIGIN = 'https://cardnd.com';

/**
 * The queries fetched at build time: public, the same for every visitor, keyed without dates or a session (the
 * platform config, the categories and the cars of a city or of the country; one vehicle, its similar models and one
 * experience, Decision 118; a city's experiences and their categories, Decision 129). Anything else (session, favourites, quotes, availability, departures, searches with
 * dates) stays in its loading state, as before. `prefix`: the key starts with these parts; `shape`: the key is
 * exactly these parts, `ANY` standing for one string (an id).
 */
const ANY = Symbol('any');
type Part = string | typeof ANY;
/**
 * A city's experience list with no search (`qk.experiences` with the default date, category and duration): the
 * list pages ship crawlable links to every experience. A searched list (a date, a category, a duration) is not.
 */
const isUndatedList = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const f = value as Partial<ExperienceFilters>;
  return (
    typeof f.city === 'string' &&
    f.city !== '' &&
    f.date === DEFAULT_EXPERIENCE_FILTERS.date &&
    f.category === DEFAULT_EXPERIENCE_FILTERS.category &&
    f.duration === DEFAULT_EXPERIENCE_FILTERS.duration &&
    Object.keys(f).length === Object.keys(DEFAULT_EXPERIENCE_FILTERS).length
  );
};

const BUILD_QUERIES: readonly (
  { prefix: readonly Part[] } | { shape: readonly Part[] } | { test: (key: readonly unknown[]) => boolean }
)[] = [
  { prefix: ['config'] },
  { prefix: ['vehicles', 'categories'] },
  { prefix: ['vehicles', 'featured'] },
  { prefix: ['vehicles', 'online'] },
  // `qk.vehicle`, `qk.similar`, `qk.experience`.
  { shape: ['vehicles', ANY] },
  { shape: ['vehicles', ANY, 'similar'] },
  { shape: ['experiences', 'one', ANY] },
  // A city's experiences and its category chips (`qk.experiences`, `qk.experienceCategories`), without a search.
  { test: (key) => key.length === 2 && key[0] === 'experiences' && isUndatedList(key[1]) },
  { shape: ['experiences', 'categories', ANY] },
];

const partMatches = (part: Part, value: unknown) =>
  part === ANY ? typeof value === 'string' && value !== '' : value === part;

export const isBuildQuery = (key: readonly unknown[]): boolean =>
  BUILD_QUERIES.some((q) =>
    'test' in q
      ? q.test(key)
      : 'prefix' in q
        ? q.prefix.every((part, i) => partMatches(part, key[i]))
        : q.shape.length === key.length && q.shape.every((part, i) => partMatches(part, key[i])),
  );

/** Plain JSON values only (no Date, Map, class instance, function, NaN…): the browser reads the data from JSON. */
export function isJsonSafe(value: unknown): boolean {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every((v) => v !== undefined && isJsonSafe(v));
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value) as unknown;
    if (proto !== Object.prototype && proto !== null) return false;
    return Object.values(value).every((v) => v === undefined || isJsonSafe(v));
  }
  return false;
}

interface PageRoute {
  context: StaticHandlerContext;
  router: DataRouter;
}

/** A page at its URL, with its router state. Throws if the URL is not a page (redirect, unknown slug, route error). */
async function route(path: string, locale: Locale): Promise<PageRoute> {
  // The module-level language store is shared by every page of the build: set it for this one.
  setPageLocale(locale === 'en' ? 'en' : null, { silent: true });
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request(`${ORIGIN}${path}`));
  if (context instanceof Response) throw new Error(`${path}: answers ${context.status} (redirect), not a page`);
  if (context.statusCode !== 200 || context.errors)
    throw new Error(`${path}: answers ${context.statusCode}, errors ${JSON.stringify(context.errors)}`);
  return { context, router: createStaticRouter(handler.dataRoutes, context) };
}

async function renderTree(
  path: string,
  { context, router }: PageRoute,
  client: QueryClient,
  report: ((head: SeoHeadReport) => void) | null = null,
) {
  const errors: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <SeoReport.Provider value={report}>
        <QueryClientProvider client={client}>
          <StaticRouterProvider router={router} context={context} hydrate={false} />
        </QueryClientProvider>
      </SeoReport.Provider>
    </StrictMode>,
    {
      onError: (error) => void errors.push(error),
      // Every Suspense boundary inline, in place: no out-of-order segments revealed by inline scripts (crawlers
      // that run no JavaScript read the page in order; nothing for a CSP to block).
      progressiveChunkSize: Number.MAX_SAFE_INTEGER,
    },
  );
  if (errors.length) throw new Error(`${path}: ${String(errors[0])}`);
  return prelude;
}

/** Renders that discover queries (a page whose data shows more parts, which use more queries): at most this many. */
const PROBE_ROUNDS = 3;

/**
 * The build-time data of one page (Decisions 115, 118). A first render, without data, puts in the cache every query
 * the page's first render uses (with its key and query function, exactly as in the browser); the public ones are
 * then fetched once through the app's own `Api`, and the page is rendered again with them, for the queries of the
 * parts that data shows (a vehicle page shows its similar models once it has its vehicle), until no new one appears.
 * Only those queries are kept (not, e.g., a record the query function also cached under its other id). A query
 * that fails is left out (its part of the page renders in its loading state, as in the browser); network limits
 * (timeouts, GET only) are the caller's (`scripts/prerender.mjs`).
 */
export async function prefetch(path: string, locale: Locale = 'fr'): Promise<PageData> {
  const page = await route(path, locale);
  const probe = createQueryClient();
  const wanted = new Map<string, Query>();
  for (let round = 0; round < PROBE_ROUNDS; round++) {
    // Rendered only for the queries it creates: the HTML is dropped.
    for await (const chunk of await renderTree(path, page, probe)) void chunk;
    const fresh = probe
      .getQueryCache()
      .getAll()
      .filter(
        (q) =>
          !wanted.has(q.queryHash) && isBuildQuery(q.queryKey) && enabled(q) && typeof q.options.queryFn === 'function',
      );
    if (!fresh.length) break;
    for (const q of fresh) wanted.set(q.queryHash, q);
    await Promise.all(
      fresh.map((q) => probe.prefetchQuery({ queryKey: q.queryKey, queryFn: q.options.queryFn, retry: false })),
    );
  }
  const state = dehydrate(probe, {
    shouldDehydrateQuery: (q) => wanted.has(q.queryHash) && q.state.status === 'success' && isJsonSafe(q.state.data),
  });
  const kept = new Set(state.queries.map((q) => q.queryHash));
  const failed = [...wanted.keys()].filter((hash) => !kept.has(hash));
  return {
    data: state.queries.length ? (JSON.parse(JSON.stringify(state)) as DehydratedState) : null,
    wanted: [...wanted.keys()],
    failed,
    reasons: failed.map((hash) => wanted.get(hash)?.state.error?.message ?? 'not JSON-safe'),
  };
}

/** The `enabled` option of the query's observer (a disabled query is not fetched in the browser either). */
function enabled(q: Query): boolean {
  const option: unknown = 'enabled' in q.options ? q.options.enabled : undefined;
  return typeof option === 'function' ? (option as (query: Query) => unknown)(q) !== false : option !== false;
}

/**
 * Renders one page, with its build-time data (`prefetch`) when given. Throws if the URL is not a page (redirect,
 * unknown slug, route or render error): a prerendered file must hold the page itself.
 */
export async function render(
  path: string,
  locale: Locale = 'fr',
  data: DehydratedState | null = null,
): Promise<RenderedPage> {
  const page = await route(path, locale);
  const client = createQueryClient();
  if (data) hydrateBuildData(client, data);
  let noindex = false;
  let head: SeoHeadReport | null = null;
  const prelude = await renderTree(path, page, client, (report) => {
    noindex ||= report.noindex;
    head = report;
  });

  let universe: ShellHandle['universe'] = 'veh';
  for (const match of page.context.matches) {
    const shell = (match.route.handle as { shell?: ShellHandle } | undefined)?.shell;
    if (shell) universe = shell.universe;
  }
  return { prelude, universe, noindex, head };
}
