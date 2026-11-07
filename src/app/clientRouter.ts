import { createBrowserRouter, matchRoutes, type DataRouter, type RouteObject } from 'react-router';

/**
 * Loads the code of every route the URL matches (each page is a `lazy` chunk) and puts it on the route, so a router
 * created afterwards is ready at once: its first render is the page, as in the prerendered HTML, not an empty
 * placeholder while the chunk loads. A chunk that fails to load is left `lazy`: the router tries it again and shows
 * its error screen, as without this step.
 */
export async function resolveLazyMatches(routes: RouteObject[], pathname: string): Promise<void> {
  const matches = matchRoutes(routes, pathname) ?? [];
  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy !== 'function') return;
      try {
        Object.assign(route, await route.lazy());
        delete route.lazy;
      } catch {
        /* the router loads it again (and shows RouteError if it still fails) */
      }
    }),
  );
}

/** The browser router of the app; `preload` first loads the current page's code (prerendered pages). */
export async function createClientRouter(
  routes: RouteObject[],
  { preload }: { preload: boolean },
): Promise<DataRouter> {
  if (preload) await resolveLazyMatches(routes, window.location.pathname);
  return createBrowserRouter(routes);
}
