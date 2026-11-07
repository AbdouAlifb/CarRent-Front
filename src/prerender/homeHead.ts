/*
 * The head of the home page when `scripts/prerender.mjs` prerenders it (`--home` / `PRERENDER_HOME=1`, once the
 * host's catch-all document is `app.html`): what its `<Seo>` renders, in French. Kept out of `staticHeads()`: by
 * default `index.html` is the catch-all of every URL and must carry no canonical.
 */
import { homeDescription, homeJsonLd, homeTitle } from '@/features/content/seo';
import type { StaticHead } from './heads';

export function homeHead(): StaticHead {
  // `exactTitle`: no « · Cardnd» suffix on the home page.
  return { path: '/', title: homeTitle(), description: homeDescription(), jsonLd: homeJsonLd(), locale: 'fr' };
}
