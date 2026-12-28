/*
 * The head of every page `scripts/prerender.mjs` writes as a static file (Decision 109): crawlers and link
 * previews that run no JavaScript get the page's own title, description, canonical, Open Graph and (landing pages)
 * JSON-LD. Same functions and catalogues as the pages' `<Seo>`, in French (what crawlers get, Decision 95), so the
 * raw HTML and the rendered page agree; the English landing URLs (`/en/…`, Decision 112) in English, and every
 * landing page with its reciprocal `hreflang`. Pure, no network: the build never calls an API.
 *
 * Only pages whose head does not depend on server data are listed. The home page is not: its file is `index.html`,
 * the catch-all of every other URL, which must carry no canonical.
 */
import { paths } from '@/app/paths';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { getT, LOCALES } from '@/i18n';
import { messages as content } from '@/features/content/i18n';
import { listSeo } from '@/features/experiences/seo';
import { EXPERIENCE_CITIES, experiencesHubPath, LANDING_PAGES, type Alternates } from '@/features/landing/cities';
import { messages as landing } from '@/features/landing/i18n';
import { experienceCitySeo, landingSeo } from '@/features/landing/seo';
import { partnerSeo, softwareSeo } from '@/features/partner/seo';

export interface StaticHead {
  path: string;
  /** Full title, as `<Seo>` renders it (« · Cardnd» appended). */
  title: string;
  description: string;
  jsonLd?: object[];
  /** Language of the page (`<html lang>`, `og:locale`); French when absent. */
  locale?: 'fr' | 'en';
  /** Both language versions (`hreflang`), landing pages only. */
  alternates?: Alternates;
  /** Pages that exist only while experiences are on. */
  activities?: boolean;
  /** Canonical URL when it is another page (`/activities` → the experiences hub, Decision 131); not in the sitemap. */
  canonical?: string;
}

const full = (title: string) => `${title} · Cardnd`;

export function staticHeads(): StaticHead[] {
  const tc = getT(content, 'fr');

  const page = (path: string, title: string, description: string): StaticHead => ({
    path,
    title: full(title),
    description,
  });
  const exp = listSeo(DEFAULT_EXPERIENCE_FILTERS.city, null, undefined);
  return [
    // Every car landing page (hub, cities, airports, city × category; Decision 114), French then English.
    ...LOCALES.flatMap((locale) =>
      LANDING_PAGES.map((p) => {
        const h = landingSeo(p, getT(landing, locale), locale);
        return { ...h, title: full(h.title), locale };
      }),
    ),
    ...LOCALES.flatMap((locale) =>
      EXPERIENCE_CITIES.map((c) => {
        const h = experienceCitySeo(c, getT(landing, locale), locale);
        return { ...h, title: full(h.title), locale, activities: true };
      }),
    ),
    {
      ...page(paths.experiences, exp.title, exp.description),
      activities: true,
      ...(experiencesHubPath() !== paths.experiences && { canonical: experiencesHubPath() }),
    },
    // The agency pages (Decisions 125, 126), with their FAQPage / SoftwareApplication markup.
    ...[partnerSeo(), softwareSeo()].map((h) => ({ ...h, title: full(h.title) })),
    page(paths.about, tc('about.seoTitle'), tc('about.seoDescription')),
    page(paths.faq, tc('faq.seoTitle'), tc('faq.seoDescription')),
    page(paths.contact, tc('contact.seoTitle'), tc('contact.seoDescription')),
    page(paths.terms, tc('terms.seoTitle'), tc('terms.seoDescription')),
    page(paths.privacy, tc('privacy.seoTitle'), tc('privacy.seoDescription')),
  ];
}
