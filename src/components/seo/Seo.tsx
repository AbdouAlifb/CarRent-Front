/**
 * Page metadata. React 19 hoists <title>, <meta> and <link> rendered anywhere into <head>,
 * so a page renders `<Seo …/>` once, near its top.
 *
 * - `title` is the page name; « · Cardnd » is appended (except on the home page, `exactTitle`).
 * - `path` is the canonical path (no query string); the origin is the production site.
 * - `noindex` for private pages (account, checkout, confirmations, auth).
 * - `jsonLd`: one schema.org object or a list.
 */
const ORIGIN = 'https://cardnd.com';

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
  const fullTitle = exactTitle ? title : `${title} · Cardnd`;
  const url = path ? `${ORIGIN}${path}` : undefined;
  return (
    <>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {url && <link rel="canonical" href={url} />}
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      {url && <meta property="og:url" content={url} />}
      {image && <meta property="og:image" content={image} />}
      <meta property="og:site_name" content="Cardnd" />
      <meta property="og:locale" content="fr_MA" />
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </>
  );
}
