/*
 * Build-time render of the indexable public pages (`scripts/prerender.mjs`), built with `vite build --ssr`.
 *
 * Each page is rendered at its URL with the app's own routes, a static router and an empty query cache: what the
 * browser's first render shows before any data arrives (no network at build time, F-12). `src/main.tsx` then
 * hydrates that HTML. Rules that keep both renders equal:
 * - the page language comes from the page (`setPageLocale`), never from storage;
 * - values only the browser knows (storage, user agent, today's date) are read once `useHydrated()` is true;
 * - `<Seo>` renders nothing here: the head comes from `src/prerender/heads.ts`.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { prerenderToNodeStream, type PrerenderToNodeStreamResult } from 'react-dom/static';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import { createQueryClient } from '@/app/queryClient';
import { routes } from '@/app/router';
import type { ShellHandle } from '@/app/shell/shellConfig';
import { setPageLocale, type Locale } from '@/i18n';

export { staticHeads } from '@/prerender/heads';
export { homeHead } from '@/prerender/homeHead';

declare global {
  /** Set by `scripts/prerender.mjs`; called before each lazy page chunk is imported (see `vite.config.ts`). */
  var __cardndRouteModule: ((id: string) => void) | undefined;
}

export interface RenderedPage {
  /** The HTML of `#root` (a Node readable stream of UTF-8 bytes). */
  prelude: PrerenderToNodeStreamResult['prelude'];
  /** `data-universe` of `<html>`, as the shell sets it in the browser. */
  universe: ShellHandle['universe'];
}

const ORIGIN = 'https://cardnd.com';

/**
 * Renders one page. Throws if the URL is not a page (redirect, unknown slug, route error): a prerendered file must
 * hold the page itself.
 */
export async function render(path: string, locale: Locale = 'fr'): Promise<RenderedPage> {
  // The module-level language store is shared by every page of the build: set it for this one.
  setPageLocale(locale === 'en' ? 'en' : null, { silent: true });
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request(`${ORIGIN}${path}`));
  if (context instanceof Response) throw new Error(`${path}: answers ${context.status} (redirect), not a page`);
  if (context.statusCode !== 200 || context.errors)
    throw new Error(`${path}: answers ${context.statusCode}, errors ${JSON.stringify(context.errors)}`);
  const router = createStaticRouter(handler.dataRoutes, context);

  const errors: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </QueryClientProvider>
    </StrictMode>,
    {
      onError: (error) => void errors.push(error),
      // Every Suspense boundary inline, in place: no out-of-order segments revealed by inline scripts (crawlers
      // that run no JavaScript read the page in order; nothing for a CSP to block).
      progressiveChunkSize: Number.MAX_SAFE_INTEGER,
    },
  );
  if (errors.length) throw new Error(`${path}: ${String(errors[0])}`);

  let universe: ShellHandle['universe'] = 'veh';
  for (const match of context.matches) {
    const shell = (match.route.handle as { shell?: ShellHandle } | undefined)?.shell;
    if (shell) universe = shell.universe;
  }
  return { prelude, universe };
}
