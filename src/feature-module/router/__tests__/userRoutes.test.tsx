import fs from 'fs';
import path from 'path';
import { all_routes } from '../all_routes';

// `usermessages.tsx` shipped with the original chat build and was NEVER registered
// in any route table. Because `publicRoutes` ends with `{ path: "*" } -> <Navigate to="/">`,
// /user/user-messages did not 404 — it silently redirected to the homepage, so the
// client side of the agency chat looked "built" while being unreachable on the web.
//
// Two pages have since moved OUT of `usermodule` (and therefore out of `UserLayout`):
// Messages and Avis. Both designs are Header2 — the header with no search nav — plus
// the page plus the footer, with no breadcrumb and no dashboard menu. Their <Route>s
// now live in `router.tsx`. That move is exactly the kind of edit that can drop a
// route on the floor again, so this asserts each is registered in one file and only
// one — zero is the silent homepage bounce, two makes the layout depend on
// react-router's tie-breaking between equally-specific paths.
//
// It asserts over the SOURCE rather than importing the router: those modules pull in
// the entire page graph (react-slick, react-leaflet, lightbox CSS), several of which
// are ESM-only or need a DOM API jsdom lacks. Making the whole app import cleanly
// under jest is a much larger job than the defect this guards, and a text-level
// assertion catches exactly the failure mode that occurred — a path declared in
// all_routes with no <Route> wired to it, or a page component no route file imports.

const read = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const routerLink = read('router.link.tsx');
const router = read('router.tsx');

const HEADER2_PAGES = [
  {
    name: 'messages',
    path: '/user/user-messages',
    routeKey: 'userMessages' as const,
    component: 'UserMessages',
    module: 'usermessages',
  },
  {
    name: 'avis',
    path: '/user/user-reviews',
    routeKey: 'userReviews' as const,
    component: 'UserReview',
    module: 'userreview',
  },
];

describe.each(HEADER2_PAGES)('the $name page is actually routed', page => {
  it('declares the path in all_routes', () => {
    expect(all_routes[page.routeKey]).toBe(page.path);
  });

  it('imports the page component where it is routed', () => {
    expect(router).toMatch(
      new RegExp(`import\\s+${page.component}\\s+from\\s+["'][^"']*${page.module}["']`)
    );
  });

  it('registers it with an element', () => {
    expect(router).toContain(`all_routes.${page.routeKey}`);
    expect(router).toContain(`<${page.component} />`);
  });

  it('registers it exactly once, across both route tables', () => {
    const occurrences =
      `${routerLink}\n${router}`.match(
        new RegExp(`(?:all_)?routes\\.${page.routeKey}\\b`, 'g')
      ) || [];
    expect(occurrences).toHaveLength(1);
  });

  it('renders it under Header2 (no search nav) rather than UserLayout', () => {
    const layoutBlock = router.slice(
      router.indexOf('<Route element={<Header2PageLayout />}>'),
      router.indexOf('{/* Activities vertical')
    );
    expect(layoutBlock).toContain(`all_routes.${page.routeKey}`);

    // And it must NOT come back in usermodule.
    const usermodule = routerLink.slice(routerLink.indexOf('export const usermodule'));
    expect(usermodule).not.toContain(`routes.${page.routeKey}`);
  });
});

describe('Header2PageLayout', () => {
  it('keeps giving those pages a header and a footer', () => {
    const layoutDef = router.slice(
      router.indexOf('const Header2PageLayout'),
      router.indexOf('const ActivityDetailLayout')
    );
    expect(layoutDef).toContain('<Header2 />');
    expect(layoutDef).toContain('<Footer />');
  });
});
