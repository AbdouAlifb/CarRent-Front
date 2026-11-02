/**
 * Page metadata. React 19 hoists <title>, <meta> and <link> rendered anywhere into <head>,
 * so a page renders `<Seo …/>` once, near its top.
 *
 * - `title` is the page name; « · Cardnd » is appended (except on the home page, `exactTitle`).
 * - `path` is the canonical path (no query string); the origin is the production site.
 * - `noindex` for private pages (account, checkout, confirmations, auth).
 * - `jsonLd`: one schema.org object or a list.
 * - Language (P12, Decision 95): titles and descriptions are whatever the page passes, in the current language;
 *   the canonical URL is the same in every language (one URL per page, no hreflang); `og:locale` follows.
 *   Crawlers have no stored choice, so they get French.
 */
import { useLayoutEffect } from 'react';
import { useLocale } from '@/i18n';

const ORIGIN = 'https://cardnd.com';

/*
 * index.html's static description (the fallback for crawlers without JavaScript) becomes the page's own
 * while a page is shown, instead of a second <meta name="description"> next to it (P10).
 */
const STATIC_DESCRIPTION =
  typeof document !== 'undefined' ? document.head.querySelector<HTMLMetaElement>('meta[name="description"]') : null;

interface SeoProps {
  title: string;
  description?: string;
  path?: string;
  image?: string;
  noindex?: boolean;
  exactTitle?: boolean;
  jsonLd?: object | object[];
}

export function Seo({ title, description, path, image, noindex, exactTitle, jsonLd }: SeoProps) {
  const locale = useLocale();
  const fullTitle = exactTitle ? title : `${title} · Cardnd`;
  const url = path ? `${ORIGIN}${path}` : undefined;
  useLayoutEffect(() => {
    if (!STATIC_DESCRIPTION || !description) return;
    const previous = STATIC_DESCRIPTION.content;
    STATIC_DESCRIPTION.content = description;
    return () => {
      STATIC_DESCRIPTION.content = previous;
    };
  }, [description]);
  return (
    <>
      <title>{fullTitle}</title>
      {description && !STATIC_DESCRIPTION && <meta name="description" content={description} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {url && <link rel="canonical" href={url} />}
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      {url && <meta property="og:url" content={url} />}
      {image && <meta property="og:image" content={image} />}
      <meta property="og:site_name" content="Cardnd" />
      <meta property="og:locale" content={locale === 'en' ? 'en_GB' : 'fr_MA'} />
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </>
  );
}
