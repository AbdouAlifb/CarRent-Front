import type { RouteObject } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { resolveLazyMatches } from './clientRouter';

const Page = () => null;

describe('resolveLazyMatches (prerendered pages start on the page, not on a placeholder)', () => {
  it('loads the code of the matched routes only, and puts it on the route', async () => {
    const other = vi.fn(async () => ({ Component: Page }));
    const routes: RouteObject[] = [
      {
        path: '/',
        children: [
          { path: 'location-voiture/:citySlug', lazy: async () => ({ Component: Page }) },
          { path: 'pages/faq', lazy: other },
        ],
      },
    ];
    await resolveLazyMatches(routes, '/location-voiture/marrakech');
    const city = routes[0]?.children?.[0];
    expect(city?.lazy).toBeUndefined();
    expect(city?.Component).toBe(Page);
    expect(other).not.toHaveBeenCalled();
    expect(routes[0]?.children?.[1]?.lazy).toBe(other);
  });

  it('leaves a chunk that fails to load to the router', async () => {
    const failing = async (): Promise<{ Component: () => null }> => {
      throw new Error('chunk gone');
    };
    const routes: RouteObject[] = [{ path: '/pages/faq', lazy: failing }];
    await expect(resolveLazyMatches(routes, '/pages/faq')).resolves.toBeUndefined();
    expect(routes[0]?.lazy).toBe(failing);
  });
});
