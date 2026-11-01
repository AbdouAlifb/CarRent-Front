import type { LoaderFunctionArgs } from 'react-router';
import { redirectTo, redirectToAlias } from './legacyUrls';

const args = (url: string) => ({ request: new Request(url), params: {}, context: {} }) as unknown as LoaderFunctionArgs;
const location = (r: unknown) => (r instanceof Response ? r.headers.get('Location') : null);

describe('old URLs (P15, Decision 26)', () => {
  it('redirects /index and /user/reservations, keeping the query', async () => {
    expect(location(await redirectTo('/')(args('https://cardnd.com/index')))).toBe('/');
    expect(location(await redirectTo('/user/reservationsHistory')(args('https://cardnd.com/user/reservations?x=1')))).toBe(
      '/user/reservationsHistory?x=1',
    );
  });

  it('turns `redirectTo` into `redirect` on the sign-in pages', () => {
    expect(
      location(redirectToAlias(args('https://cardnd.com/authentication/register?redirectTo=%2Fjoin-us'))),
    ).toBe('/authentication/register?redirect=%2Fjoin-us');
    // An explicit `redirect` wins; the old key is dropped.
    expect(
      location(redirectToAlias(args('https://cardnd.com/authentication/login?redirect=%2Fa&redirectTo=%2Fb'))),
    ).toBe('/authentication/login?redirect=%2Fa');
    expect(redirectToAlias(args('https://cardnd.com/authentication/login?redirect=%2Fa'))).toBeNull();
  });
});
