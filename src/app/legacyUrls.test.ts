import type { LoaderFunctionArgs } from 'react-router';
import { legacyCategoryRedirect, redirectTo, redirectToAlias } from './legacyUrls';

const args = (url: string, params: Record<string, string> = {}) =>
  ({ request: new Request(url), params, context: {} }) as unknown as LoaderFunctionArgs;
const location = (r: unknown) => (r instanceof Response ? r.headers.get('Location') : null);

describe('old URLs (P15, Decision 26)', () => {
  it('redirects /index and /user/reservations, keeping the query', async () => {
    expect(location(await redirectTo('/')(args('https://cardnd.com/index')))).toBe('/');
    expect(
      location(await redirectTo('/user/reservationsHistory')(args('https://cardnd.com/user/reservations?x=1'))),
    ).toBe('/user/reservationsHistory?x=1');
  });

  it('turns `redirectTo` into `redirect` on the sign-in pages', () => {
    expect(location(redirectToAlias(args('https://cardnd.com/authentication/register?redirectTo=%2Fjoin-us')))).toBe(
      '/authentication/register?redirect=%2Fjoin-us',
    );
    // An explicit `redirect` wins; the old key is dropped.
    expect(
      location(redirectToAlias(args('https://cardnd.com/authentication/login?redirect=%2Fa&redirectTo=%2Fb'))),
    ).toBe('/authentication/login?redirect=%2Fa');
    expect(redirectToAlias(args('https://cardnd.com/authentication/login?redirect=%2Fa'))).toBeNull();
  });

  it('sends the old sitemap category URLs to the Marrakech category pages (Decision 114)', () => {
    const at = (slug: string, query = '') =>
      location(
        legacyCategoryRedirect(
          args(`https://cardnd.com/listings/listing-grid/${slug}${query}`, { categorySlug: slug }),
        ),
      );
    expect(at('economy')).toBe('/location-voiture/marrakech/economique');
    expect(at('luxury')).toBe('/location-voiture/marrakech/luxe');
    expect(at('suv-44')).toBe('/location-voiture/marrakech/suv-4x4');
    expect(at('suv-4x4')).toBe('/location-voiture/marrakech/suv-4x4');
    // No category page: the results page, as before (its canonical points to the city).
    for (const slug of ['standard', 'sport', 'van-mpv', 'scooter']) expect(at(slug)).toBeNull();
    // A search link (query) keeps the results page with its filters.
    expect(at('economy', '?city=Rabat&type=car')).toBeNull();
    expect(legacyCategoryRedirect(args('https://cardnd.com/listings/listing-grid'))).toBeNull();
  });
});
