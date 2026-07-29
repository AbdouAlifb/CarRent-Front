import fs from 'fs';
import path from 'path';
import { all_routes } from '../all_routes';

// `usermessages.tsx` shipped with the original chat build and was NEVER registered
// in `usermodule`. Because `publicRoutes` ends with `{ path: "*" } -> <Navigate to="/">`,
// /user/user-messages did not 404 — it silently redirected to the homepage, so the
// client side of the agency chat looked "built" while being unreachable on the web.
//
// This asserts over the SOURCE rather than importing `router.link.tsx`: that module
// pulls in the entire page graph (react-slick, react-leaflet, lightbox CSS), several
// of which are ESM-only or need a DOM API jsdom lacks. Making the whole app import
// cleanly under jest is a much larger job than the defect this guards, and a
// text-level assertion catches exactly the failure mode that occurred — a path
// declared in all_routes with no <Route> wired to it, or a page component that no
// route file imports.

const ROUTER_LINK = path.join(__dirname, '..', 'router.link.tsx');
const source = fs.readFileSync(ROUTER_LINK, 'utf8');

describe('the messages page is actually routed', () => {
  it('declares the path in all_routes', () => {
    expect(all_routes.userMessages).toBe('/user/user-messages');
  });

  it('imports the page component', () => {
    expect(source).toMatch(/import\s+UserMessages\s+from\s+["'][^"']*usermessages["']/);
  });

  it('registers it in the usermodule route table', () => {
    const usermodule = source.slice(source.indexOf('export const usermodule'));
    expect(usermodule).toContain('routes.userMessages');
    expect(usermodule).toContain('<UserMessages />');
  });

  it('registers it exactly once', () => {
    const occurrences = source.match(/routes\.userMessages/g) || [];
    expect(occurrences).toHaveLength(1);
  });
});
