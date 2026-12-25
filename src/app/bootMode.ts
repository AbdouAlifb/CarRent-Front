/**
 * Query parameters that change nothing a page renders: campaign tags, ad and click ids (Google Ads `gclid`,
 * `gad_source`, `gad_campaignid`, `gbraid`, `wbraid`, `dclid`; Merchant Center `srsltid`; Meta `fbclid`; Microsoft
 * `msclkid`; TikTok `ttclid`; X `twclid`; LinkedIn `li_fat_id`; Yandex `yclid`; Mailchimp `mc_cid`, `mc_eid`;
 * Instagram `igshid`; Google Analytics cross-domain `_ga`, `_gl`). Also `currency` / `devise` (Decision 127): read at boot
 * into the stored choice, so `canHydrate` already sees its effect through `currency`.
 */
const INERT_PARAM =
  /^(utm_[a-z_]+|gclid|gad_source|gad_campaignid|gbraid|wbraid|dclid|srsltid|fbclid|msclkid|ttclid|twclid|li_fat_id|yclid|mc_cid|mc_eid|igshid|_ga|_gl|currency|devise)$/i;

/**
 * Whether the browser can hydrate a prerendered page (Decisions 113, 115, 118), already known to be the HTML of
 * this very URL: only when its first render equals that HTML. The visitor's language must be the page's
 * (`pageLang`, `<html lang>`) and the currency MAD, and the URL must have no query parameter a page reads at its
 * first render (a vehicle page's dates, an experience page's option and party); campaign tags and click ids
 * (`utm_*`, `gclid`…) are ignored. The visitor's stored vehicle search needs no exception: the search is the build
 * day's until hydrated (`VehicleSearchProvider`), then the visitor's. Otherwise: `createRoot`, as everywhere else.
 */
export function canHydrate({
  search,
  pageLang,
  locale,
  currency,
}: {
  /** `location.search`. */
  search: string;
  pageLang: string;
  /** The visitor's language and currency (stored choice or default). */
  locale: string;
  currency: string;
}): boolean {
  const query = [...new URLSearchParams(search).keys()].some((key) => !INERT_PARAM.test(key));
  return !query && locale === pageLang && currency === 'MAD';
}
