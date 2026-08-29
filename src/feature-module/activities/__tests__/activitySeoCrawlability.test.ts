import { readFileSync } from 'fs';
import path from 'path';

/**
 * Regression guard for the 2026-08-29 SEO unblock.
 *
 * The activities vertical launched on 2026-08-28 but stayed uncrawlable for a day:
 * robots.txt still carried `Disallow: /activities`, and the sitemap generator kept
 * the pre-launch `=== "true"` flag while its API endpoints were plain `undefined`,
 * so every detail URL was dropped silently. Both are asserted here so a revert is
 * caught by the suite instead of by the ranking.
 */

const projectRoot = process.cwd();
const robots = readFileSync(path.join(projectRoot, 'public', 'robots.txt'), 'utf8');
const generator = readFileSync(
  path.join(projectRoot, 'src', 'scripts', 'generate-sitemap.mjs'),
  'utf8'
);

const disallowedPaths = robots
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.toLowerCase().startsWith('disallow:'))
  .map((line) => line.slice('disallow:'.length).trim());

describe('activities crawlability', () => {
  test('robots.txt lets crawlers reach the activities vertical', () => {
    const blocksActivities = disallowedPaths.some(
      (rule) => rule === '/activities' || rule.startsWith('/activities/')
    );
    expect(blocksActivities).toBe(false);
  });

  test('robots.txt still blocks the private flows and the API', () => {
    expect(disallowedPaths).toEqual(
      expect.arrayContaining(['/api/', '/checkout/', '/account/', '/auth/', '/admin/'])
    );
  });

  test('robots.txt still advertises the sitemap', () => {
    expect(robots).toContain('Sitemap: https://cardnd.com/sitemap.xml');
  });

  test('the sitemap generator keeps the launched (inverted) activities default', () => {
    expect(generator).toContain(
      'process.env.REACT_APP_ACTIVITIES_ENABLED !== "false"'
    );
    expect(generator).not.toContain(
      'process.env.REACT_APP_ACTIVITIES_ENABLED === "true"'
    );
  });

  test('the sitemap generator falls back to a real API base when no endpoint is set', () => {
    // It is a plain Node postbuild step and never loads .env*, so an unset
    // variable must not mean "emit no detail URLs".
    expect(generator).toContain('https://api.cardnd.com');
    expect(generator).toContain('/api/client/activities/sitemap');
  });
});
