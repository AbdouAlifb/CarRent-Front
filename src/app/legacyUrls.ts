/*
 * Old URLs of the current site that must keep working (P15, ROUTES §3, Decision 26), wired from router.tsx:
 * redirects (`/index`, `/user/reservations`), the sign-in `redirectTo` alias and the experiences query
 * (`/activities?city=&date=&categoryId=` from e-mails and cross-sell links).
 */
import { redirect, type LoaderFunctionArgs } from 'react-router';
import { categoryPath, landingCategory, legacyCategoryKey, mainCity } from '@/features/landing/cities';

/** Loader redirecting to `to`, the query string kept. */
export const redirectTo =
  (to: string) =>
  ({ request }: LoaderFunctionArgs) => {
    const { search } = new URL(request.url);
    return redirect(`${to}${search}`);
  };

/** Sign-up and sign-in of the old site read `?redirectTo=`; the new pages read `?redirect=`. */
export function redirectToAlias({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const legacy = url.searchParams.get('redirectTo');
  if (legacy === null) return null;
  url.searchParams.delete('redirectTo');
  if (!url.searchParams.has('redirect')) url.searchParams.set('redirect', legacy);
  return redirect(`${url.pathname}?${url.searchParams}`);
}

/**
 * The old sitemap's category URLs (`/listings/listing-grid/<economy|luxury|suv-44>`, Decision 114), opened bare (no
 * query: search engines, old bookmarks), go to the Marrakech category page; the old site's grid was Marrakech's.
 * With a query (a search link) or any other slug (`standard`, `sport`, `van-mpv`…) the results page shows as before,
 * its canonical pointing to the city's page (`resultsSeo`).
 */
export function legacyCategoryRedirect({ request, params }: LoaderFunctionArgs) {
  const slug = params.categorySlug;
  if (!slug || new URL(request.url).search) return null;
  const key = legacyCategoryKey(slug);
  return key ? redirect(categoryPath(mainCity('marrakech'), landingCategory(key), 'fr')) : null;
}
