// @vitest-environment node
/**
 * The build-time render (`src/entry-server.tsx`): the landing and content pages' HTML holds what crawlers need
 * (H1, copy, FAQ, internal links) in the page's language, without head tags (they come from `heads.ts`).
 */
import { describe, expect, it } from 'vitest';
import { render } from './entry-server';

async function html(path: string, locale: 'fr' | 'en' = 'fr') {
  const { prelude, universe } = await render(path, locale);
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return { body: Buffer.concat(chunks).toString('utf8'), universe };
}

describe('prerendered page bodies', () => {
  it('renders a city landing page with its H1, FAQ and links to the other cities, in French', async () => {
    const { body, universe } = await html('/location-voiture/marrakech');
    expect(universe).toBe('veh');
    expect(body).toMatch(/<h1[^>]*>Location de voiture à <span[^>]*>Marrakech<\/span><\/h1>/);
    expect(body).toContain('Questions fréquentes');
    expect(body).toContain('href="/location-voiture/casablanca"');
    expect(body).not.toMatch(/<title|rel="canonical"|application\/ld\+json/);
    // In order, without out-of-order Suspense segments revealed by scripts.
    expect(body).not.toMatch(/<script|<template/);
  }, 30_000);

  it('renders an English landing page in English, with an English shell', async () => {
    const { body } = await html('/en/car-rental/marrakech', 'en');
    expect(body).toMatch(/<h1[^>]*>Car rental in <span[^>]*>Marrakech<\/span><\/h1>/);
    expect(body).toContain('Frequently asked questions');
    expect(body).not.toContain('Questions fréquentes');
  }, 30_000);

  it('renders the experiences city page in the experiences universe', async () => {
    expect((await html('/activites/marrakech')).universe).toBe('exp');
  }, 30_000);

  it('refuses a URL that redirects', async () => {
    await expect(html('/index')).rejects.toThrow(/redirect/);
  }, 30_000);
});
