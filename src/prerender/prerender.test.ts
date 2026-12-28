// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/paths';
import { LANDING_PAGES, landingPath } from '@/features/landing/cities';
import { staticHeads, type StaticHead } from './heads';

interface PrerenderModule {
  renderPage(template: string, head: StaticHead): string;
  outputFiles(path: string, layout?: string): string[];
}
// The prerender is a Node script (scripts/prerender.mjs); its rendering is pure.
const SCRIPT = '../../scripts/prerender.mjs';
const load = () => import(/* @vite-ignore */ SCRIPT) as Promise<PrerenderModule>;
const TEMPLATE = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe('static heads (Decision 109)', () => {
  it('lists every landing page and the content pages once, never the home page', () => {
    const heads = staticHeads();
    const list = heads.map((h) => h.path);
    expect(new Set(list).size).toBe(list.length);
    for (const p of LANDING_PAGES) {
      expect(list).toContain(landingPath(p, 'fr'));
      expect(list).toContain(landingPath(p, 'en'));
    }
    expect(list).toEqual(
      expect.arrayContaining([
        paths.carHub,
        paths.carHubEn,
        '/location-voiture/casablanca/aeroport-mohammed-v',
        '/en/car-rental/tangier/airport',
        '/location-voiture/fes/suv-4x4',
        '/location-voiture/kenitra',
      ]),
    );
    expect(list).toContain('/en/experiences/marrakech');
    expect(list.filter((p) => p.startsWith('/en/'))).toHaveLength(LANDING_PAGES.length + 1);
    expect(list).toEqual(
      expect.arrayContaining([paths.experienceCity('marrakech'), paths.experiences, paths.faq, paths.about]),
    );
    expect(list).not.toContain('/');
    for (const h of heads) {
      expect(h.title).toMatch(/ · Cardnd$/);
      expect(h.description.length).toBeGreaterThan(40);
      expect(h.description.length).toBeLessThanOrEqual(200);
    }
    // Every head title is its own (no two pages compete for one title).
    expect(new Set(heads.map((h) => h.title)).size).toBe(heads.length);
  });

  it('replaces the generic head of index.html with one title, description and canonical', async () => {
    const { renderPage } = await load();
    const head = staticHeads().find((h) => h.path === '/location-voiture/marrakech') as StaticHead;
    const html = renderPage(TEMPLATE, head);
    expect(count(html, /<title/g)).toBe(1);
    expect(count(html, /name="description"/g)).toBe(1);
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(count(html, /property="og:title"/g)).toBe(1);
    expect(html).toContain(
      '<link data-static-head rel="canonical" href="https://cardnd.com/location-voiture/marrakech" />',
    );
    expect(html).toContain('Location de voiture à Marrakech');
    expect(html).toContain('"@type":"BreadcrumbList"');
    // The visible questions, marked up (Decision 114); live offers are never in the static head.
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).not.toContain('AggregateOffer');
    // The rest of the template (icons, the app's entry) is kept.
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('<div id="root"></div>');
  });

  it('points the canonical of /activities to the experiences hub (Decision 131)', async () => {
    const { renderPage } = await load();
    const head = staticHeads().find((h) => h.path === paths.experiences) as StaticHead;
    expect(head.canonical).toBe('/activites/marrakech');
    const html = renderPage(TEMPLATE, head);
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(html).toContain('<link data-static-head rel="canonical" href="https://cardnd.com/activites/marrakech" />');
    expect(html).toContain('property="og:url" content="https://cardnd.com/activites/marrakech"');
    // Every other page is its own canonical.
    expect(staticHeads().filter((h) => h.canonical)).toHaveLength(1);
  });

  it('writes reciprocal hreflang on the landing pages and the English page in English (Decision 112)', async () => {
    const { renderPage } = await load();
    const heads = staticHeads();
    const fr = heads.find((h) => h.path === '/location-voiture/tanger') as StaticHead;
    const en = heads.find((h) => h.path === '/en/car-rental/tangier') as StaticHead;
    const alternates = [
      '<link data-static-head rel="alternate" hreflang="fr" href="https://cardnd.com/location-voiture/tanger" />',
      '<link data-static-head rel="alternate" hreflang="en" href="https://cardnd.com/en/car-rental/tangier" />',
      '<link data-static-head rel="alternate" hreflang="x-default" href="https://cardnd.com/location-voiture/tanger" />',
    ];
    const frHtml = renderPage(TEMPLATE, fr);
    const enHtml = renderPage(TEMPLATE, en);
    for (const tag of alternates) {
      expect(frHtml).toContain(tag);
      expect(enHtml).toContain(tag);
    }
    expect(frHtml).toContain('<html lang="fr"');
    expect(frHtml).toContain('content="fr_MA"');
    expect(enHtml).toContain('<html lang="en"');
    expect(enHtml).toContain('content="en_GB"');
    expect(enHtml).toContain(
      '<link data-static-head rel="canonical" href="https://cardnd.com/en/car-rental/tangier" />',
    );
    expect(enHtml).toContain('<title data-static-head>Car rental in Tangier');
    expect(count(enHtml, /rel="canonical"/g)).toBe(1);
    const exp = heads.find((h) => h.path === '/en/experiences/marrakech') as StaticHead;
    expect(exp).toMatchObject({ locale: 'en', activities: true, alternates: { fr: '/activites/marrakech' } });
    // Other pages stay one French URL, without hreflang.
    const faq = renderPage(TEMPLATE, heads.find((h) => h.path === paths.faq) as StaticHead);
    expect(faq).not.toContain('hreflang');
    expect(faq).toContain('<html lang="fr"');
  });

  it('escapes text and keeps JSON-LD inside its script', async () => {
    const { renderPage } = await load();
    const html = renderPage(TEMPLATE, {
      path: '/x',
      title: 'A & B <c> "d"',
      description: 'Desc that is long enough to be a description, with "quotes".',
      jsonLd: [{ name: '</script><b>' }],
    });
    expect(html).toContain('<title data-static-head>A &amp; B &lt;c&gt; "d"</title>');
    expect(html).toContain('content="A &amp; B &lt;c&gt; &quot;d&quot;"');
    expect(html).toContain('\\u003c/script>\\u003cb>');
  });

  it('writes <path>.html by default; <path>/index.html only on request', async () => {
    const { outputFiles } = await load();
    expect(outputFiles('/pages/faq')).toEqual(['pages/faq.html']);
    expect(outputFiles('/pages/faq', 'dir')).toEqual(['pages/faq/index.html']);
    expect(outputFiles('/pages/faq', 'both')).toEqual(['pages/faq/index.html', 'pages/faq.html']);
  });
});
