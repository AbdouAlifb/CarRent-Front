import type { Api } from './api';
import { createHttpApi } from './http';
import { createMockApi } from './mock/mockApi';

/**
 * The single data source of the app. Pages never import this directly: they use the hooks in
 * services/queries.
 *
 *   VITE_DATA_SOURCE=mock | http   explicit choice
 *   (unset)                        `http` when REACT_APP_BASE_URL is set, else `mock`
 *
 * In dev (`npm run dev`), Vite proxies /api, /uploads, /static and /socket.io to VITE_API_PROXY
 * (default http://127.0.0.1:5055, the local backend): the base URL is then empty (same origin, no
 * CORS). A build uses REACT_APP_BASE_URL as the API origin, or the same origin when built with
 * VITE_API_SAME_ORIGIN=true (e.g. to test a build with `vite preview`, which proxies too).
 */
export function apiBaseUrl(env: ImportMetaEnv = import.meta.env): string {
  if (env.DEV || env.VITE_API_SAME_ORIGIN === 'true') return '';
  return (env.REACT_APP_BASE_URL ?? '').replace(/\/$/, '');
}

/*
 * Written on the `import.meta.env.*` literals that Vite replaces at build time: the condition folds
 * to a constant, so an http build drops the demo data and its 6 MB of photos (see vite.config.ts),
 * and a mock build drops the http layer.
 */
const useHttp =
  import.meta.env.VITE_DATA_SOURCE === 'http' ||
  (import.meta.env.VITE_DATA_SOURCE !== 'mock' && !!import.meta.env.REACT_APP_BASE_URL);

export const api: Api = useHttp
  ? createHttpApi({
      baseUrl: apiBaseUrl(),
      activitiesEnabled: import.meta.env.REACT_APP_ACTIVITIES_ENABLED !== 'false',
      // Results page size (P15); only tests set it, to page through a small local fleet.
      resultsPageSize: Number(import.meta.env.VITE_RESULTS_PAGE_SIZE) || undefined,
    })
  : createMockApi();

export { ApiError } from './api';
export type { Api } from './api';
