/*
 * The head of every page `scripts/prerender.mjs` writes as a static file (Decision 109): crawlers and link
 * previews that run no JavaScript get the page's own title, description, canonical, Open Graph and (landing pages)
 * JSON-LD. Same functions and catalogues as the pages' `<Seo>`, in French (what crawlers get, Decision 95), so the
 * raw HTML and the rendered page agree. Pure, no network: the build never calls an API.
 *
 * Only pages whose head does not depend on server data are listed. The home page is not: its file is `index.html`,
 * the catch-all of every other URL, which must carry no canonical.
 */
import { paths } from '@/app/paths';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { getT } from '@/i18n';
import { messages as content } from '@/features/content/i18n';
import { listSeo } from '@/features/experiences/seo';
import { CAR_CITIES, EXPERIENCE_CITIES } from '@/features/landing/cities';
import { messages as landing } from '@/features/landing/i18n';
import { carCitySeo, experienceCitySeo } from '@/features/landing/seo';
import { messages as partner } from '@/features/partner/i18n';

export interface StaticHead {
  path: string;
  /** Full title, as `<Seo>` renders it (« · Cardnd» appended). */
  title: string;
  description: string;
  jsonLd?: object[];
  /** Pages that exist only while experiences are on. */
  activities?: boolean;
}

const full = (title: string) => `${title} · Cardnd`;

export function staticHeads(): StaticHead[] {
  const tc = getT(content, 'fr');
  const tp = getT(partner, 'fr');
  const tl = getT(landing, 'fr');
  const page = (path: string, title: string, description: string): StaticHead => ({
    path,
    title: full(title),
    description,
  });
  const exp = listSeo(DEFAULT_EXPERIENCE_FILTERS.city, null, undefined);
  return [
    ...CAR_CITIES.map((c) => {
      const h = carCitySeo(c, tl);
      return { path: h.path, title: full(h.title), description: h.description, jsonLd: h.jsonLd };
    }),
    ...EXPERIENCE_CITIES.map((c) => {
      const h = experienceCitySeo(c, tl);
      return { path: h.path, title: full(h.title), description: h.description, jsonLd: h.jsonLd, activities: true };
    }),
    { ...page(paths.experiences, exp.title, exp.description), activities: true },
    page(paths.partner, tp('seoTitle'), tp('seoDescription')),
    page(paths.about, tc('about.seoTitle'), tc('about.seoDescription')),
    page(paths.faq, tc('faq.seoTitle'), tc('faq.seoDescription')),
    page(paths.contact, tc('contact.seoTitle'), tc('contact.seoDescription')),
    page(paths.terms, tc('terms.seoTitle'), tc('terms.seoDescription')),
    page(paths.privacy, tc('privacy.seoTitle'), tc('privacy.seoDescription')),
  ];
}
