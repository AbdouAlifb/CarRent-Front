import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/paths';
import { CAR_CITIES } from '@/features/landing/cities';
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
    for (const c of CAR_CITIES) expect(list).toContain(paths.carCity(c.slug));
    expect(list).toEqual(
      expect.arrayContaining([paths.experienceCity('marrakech'), paths.experiences, paths.faq, paths.about]),
    );
    expect(list).not.toContain('/');
    for (const h of heads) {
      expect(h.title).toMatch(/ · Cardnd$/);
      expect(h.description.length).toBeGreaterThan(40);
    }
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
    // The rest of the template (icons, the app's entry) is kept.
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('<div id="root"></div>');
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
