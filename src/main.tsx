import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@/design-system/global.css';
import { App } from '@/app/App';
import { canHydrate } from '@/app/bootMode';
import { hydrateBuildData, readBuildData } from '@/app/buildData';
import { createClientRouter } from '@/app/clientRouter';
import { installPreloadRecovery } from '@/app/preloadRecovery';
import { createQueryClient } from '@/app/queryClient';
import { routes } from '@/app/router';
import { initialCurrency } from '@/app/state/preferences';
import { applyDocumentLang, getLocale, setPageLocale } from '@/i18n';
import { bootStorage } from '@/services';

declare global {
  interface Window {
    /** How the page started: `hydrate` (prerendered HTML kept) or `render` (client render). Read by e2e checks. */
    __cardndBoot?: 'hydrate' | 'render';
    /** Errors React recovered from while hydrating (it then renders the page again on the client). */
    __hydrationErrors?: string[];
  }
}

// The old site's storage keys and an already-expired session, before any request or stored preference is read.
bootStorage();
// A chunk of the previous deploy is gone: reload once.
installPreloadRecovery();

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing from index.html');

/*
 * A page prerendered at build time (`scripts/prerender.mjs`): `#root` holds its HTML and names its URL, and
 * `<html lang>` is its language. Only that very URL is hydrated (`index.html`, the catch-all of every other URL,
 * holds no page), and only when the browser's first render equals that HTML (`canHydrate`: the visitor's language
 * and currency are the page's, no query parameter the page reads); otherwise the page is rendered on the client as
 * everywhere else (the HTML stays on screen until then).
 */
const prerendered = root.dataset.prerendered === window.location.pathname && root.firstElementChild !== null;
// The `/en/…` pages are English for this page view (EnglishPages), from their first render.
if (prerendered && document.documentElement.lang === 'en') setPageLocale('en', { silent: true });
const hydrate =
  prerendered &&
  canHydrate({
    search: window.location.search,
    pageLang: document.documentElement.lang,
    locale: getLocale(),
    currency: initialCurrency(),
  });
// The stored language (P12) before the first paint: `<html lang>` is right from the start.
applyDocumentLang(getLocale());

async function start(container: HTMLElement) {
  const router = await createClientRouter(routes, { preload: prerendered });
  const queryClient = createQueryClient();
  // The page's build-time data (Decision 115): the first render equals the HTML, then every query refetches.
  const data = hydrate ? readBuildData() : null;
  if (data) hydrateBuildData(queryClient, data);
  const app = (
    <StrictMode>
      <App router={router} queryClient={queryClient} />
    </StrictMode>
  );
  window.__cardndBoot = hydrate ? 'hydrate' : 'render';
  if (!hydrate) {
    createRoot(container).render(app);
    return;
  }
  hydrateRoot(container, app, {
    // React then renders the page again on the client: correct, but the prerender's gain is lost. Never silent.
    onRecoverableError(error, info) {
      const message = error instanceof Error ? error.message : String(error);
      (window.__hydrationErrors ??= []).push(message);
      console.error('Hydration error:', error, info.componentStack ?? '');
    },
  });
}

void start(root);
