#!/usr/bin/env node
/**
 * Static heads (Decision 109), run by the `build` script after `vite build`:
 *
 *   node scripts/prerender.mjs [--dist=build] [--layout=html|dir|both]
 *
 * For every page of `src/prerender/heads.ts` (city landing pages in French and English, experiences hub, partner and
 * content pages) it copies `build/index.html` with that page's title, description, canonical, `hreflang` (landing
 * pages, Decision 112), Open Graph and JSON-LD in place of the generic `data-static-head` tags, and writes it as
 * `build/<path>.html` (layout `html`, the default; an English page also gets `<html lang="en">`). `dir` writes
 * `build/<path>/index.html` instead: only use it once the host is known not to redirect `/x` to `/x/` (a redirect would
 * contradict the canonical of legacy URLs such as `/pages/faq`). If the host serves neither, the catch-all still serves
 * the app, whose `<Seo>` sets the same head: nothing breaks (LAUNCH-CHECKLIST, SEO check).
 * The body is unchanged: the app renders the page. `index.html` itself is never touched (it is the catch-all of
 * every URL and must carry no canonical).
 *
 * No network: `fetch` is disabled while the heads are computed (the build never calls an API, F-12).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://cardnd.com';

const attr = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** JSON inside <script>: no `</script>` can close it early. */
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

/** Pure: the head tags of one page, each marked `data-static-head` so `<Seo>` replaces them. */
export function headTags(head) {
  const url = `${SITE}${head.path}`;
  const tags = [
    `<title data-static-head>${text(head.title)}</title>`,
    `<meta data-static-head name="description" content="${attr(head.description)}" />`,
    `<link data-static-head rel="canonical" href="${attr(url)}" />`,
    // Landing pages (Decision 112): reciprocal hreflang, French as x-default.
    ...(head.alternates
      ? [
          ['fr', head.alternates.fr],
          ['en', head.alternates.en],
          ['x-default', head.alternates.fr],
        ].map(
          ([lang, path]) =>
            `<link data-static-head rel="alternate" hreflang="${lang}" href="${attr(`${SITE}${path}`)}" />`,
        )
      : []),
    `<meta data-static-head property="og:type" content="website" />`,
    `<meta data-static-head property="og:title" content="${attr(head.title)}" />`,
    `<meta data-static-head property="og:description" content="${attr(head.description)}" />`,
    `<meta data-static-head property="og:url" content="${attr(url)}" />`,
    `<meta data-static-head property="og:image" content="${SITE}/og-cardnd.jpg" />`,
    `<meta data-static-head property="og:site_name" content="Cardnd" />`,
    `<meta data-static-head property="og:locale" content="${head.locale === 'en' ? 'en_GB' : 'fr_MA'}" />`,
    `<meta data-static-head name="twitter:card" content="summary_large_image" />`,
  ];
  if (head.jsonLd?.length)
    tags.push(
      `<script data-static-head type="application/ld+json">${json(head.jsonLd.length === 1 ? head.jsonLd[0] : head.jsonLd)}</script>`,
    );
  return tags;
}

/** One static head tag of the template, on its own line (with a closing tag for title and script). */
const STATIC_TAG =
  /^[ \t]*<(title|meta|link|script)\b[^>]*\bdata-static-head\b[^>]*>(?:[^<]*<\/(?:title|script)>)?[ \t]*\r?\n?/gm;

/**
 * Pure: `index.html` with its static head replaced by the page's, and `<html lang>` set to the page's language.
 * Throws if the template has none.
 */
export function renderPage(template, head) {
  const first = template.search(STATIC_TAG);
  if (first < 0) throw new Error('index.html has no data-static-head tags');
  const indent = /^[ \t]*/.exec(template.slice(first))[0];
  const stripped = template.replace(STATIC_TAG, '');
  const block = headTags(head)
    .map((t) => `${indent}${t}\n`)
    .join('');
  const html = `${stripped.slice(0, first)}${block}${stripped.slice(first)}`;
  return head.locale === 'en' ? html.replace(/<html lang="fr"/, '<html lang="en"') : html;
}

/** Output files of a page path for a layout. */
export function outputFiles(path, layout = 'html') {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const files = [];
  if (layout !== 'html') files.push(`${clean}/index.html`);
  if (layout !== 'dir') files.push(`${clean}.html`);
  return files;
}

/* ── CLI ────────────────────────────────────────────────────────────────── */

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = resolve(root, arg('dist') ?? 'build');
  const layout = arg('layout') ?? process.env.PRERENDER_LAYOUT ?? 'html';
  globalThis.fetch = () => {
    throw new Error('prerender: no network during the build');
  };
  const { createServer } = await import('vite');
  const vite = await createServer({
    root,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { staticHeads } = await vite.ssrLoadModule('/src/prerender/heads.ts');
    const template = readFileSync(join(dist, 'index.html'), 'utf8');
    const heads = staticHeads();
    for (const head of heads)
      for (const file of outputFiles(head.path, layout)) {
        const out = join(dist, file);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, renderPage(template, head));
      }
    console.log(`prerender: ${heads.length} pages (${layout}) → ${dist}`);
  } finally {
    await vite.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`prerender: ${e.message}`);
    process.exit(1);
  });
}
