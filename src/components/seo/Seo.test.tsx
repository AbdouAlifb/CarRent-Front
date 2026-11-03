import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Seo } from './Seo';
import { DEFAULT_SHARE_IMAGE } from './staticHead';

const head = () => document.head;
const all = (sel: string) => [...head().querySelectorAll(sel)];

afterEach(() => {
  cleanup(); // unmount first: React removes the tags it hoisted
  head().innerHTML = '';
});

describe('Seo (Decisions 108–108)', () => {
  it('replaces the static head of index.html or a prerendered page instead of adding a second one', () => {
    head().innerHTML = `
      <meta charset="UTF-8" />
      <title data-static-head>Static</title>
      <meta data-static-head name="description" content="Static description" />
      <link data-static-head rel="canonical" href="https://cardnd.com/location-voiture/marrakech" />
      <meta data-static-head property="og:image" content="https://cardnd.com/og-cardnd.jpg" />
      <script data-static-head type="application/ld+json">{}</script>`;
    render(<Seo title="Page" description="Its own description" path="/location-voiture/marrakech" />);
    expect(all('title').map((n) => n.textContent)).toEqual(['Page · Cardnd']);
    expect(all('meta[name="description"]').map((n) => n.getAttribute('content'))).toEqual(['Its own description']);
    expect(all('link[rel="canonical"]').map((n) => n.getAttribute('href'))).toEqual([
      'https://cardnd.com/location-voiture/marrakech',
    ]);
    expect(all('[data-static-head]')).toHaveLength(0);
    expect(all('script[type="application/ld+json"]')).toHaveLength(0);
    // Unrelated head tags stay.
    expect(all('meta[charset]')).toHaveLength(1);
  });

  it('falls back to the site description and the default share image', () => {
    render(<Seo title="Messages" noindex />);
    expect(head().querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(/agences vérifiées/);
    expect(head().querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(DEFAULT_SHARE_IMAGE);
    expect(head().querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image');
    expect(head().querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
