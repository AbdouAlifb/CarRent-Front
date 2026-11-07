import { hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';

/**
 * Build-time data of a prerendered page (Decision 115): the public queries its first render uses, fetched by
 * `src/entry-server.tsx` and embedded by `scripts/prerender.mjs` as `<script type="application/json" id=…>`. The
 * page was rendered with exactly this cache; `src/main.tsx` puts it in the browser's cache before hydrating, so the
 * first client render shows the same cars and prices.
 */
export const BUILD_DATA_ID = '__CARDND_QUERY__';

/**
 * Puts build-time data in a fresh query cache (the server's and the browser's, the same way). The data keeps its
 * build-time `dataUpdatedAt` and is marked stale, so every query refetches when its page mounts, including the ones
 * kept for the whole visit (the platform config): the live values replace it right after hydration.
 */
export function hydrateBuildData(client: QueryClient, state: DehydratedState): void {
  hydrate(client, state);
  void client.invalidateQueries({ refetchType: 'none' });
}

/** The build-time data embedded in the document, or null (none, or unreadable: the page then loads its data). */
export function readBuildData(doc: Document = document): DehydratedState | null {
  const text = doc.getElementById(BUILD_DATA_ID)?.textContent;
  if (!text) return null;
  try {
    const state = JSON.parse(text) as Partial<DehydratedState> | null;
    return state && Array.isArray(state.queries) ? (state as DehydratedState) : null;
  } catch {
    return null;
  }
}
