# SEO review of CarRent-Web

Date: 2026-11-03, on commit `17f6efa`. Status: plan approved by the owner and **built** the same day (INVENTORY
Decisions 108–111); section 5 lists what the owner does outside the code.

Target queries, French first: «location de voiture maroc», «location voiture marrakech / casablanca / rabat / tanger /
fes / agadir», «expérience maroc», «activités marrakech»; English second: «experiences in marrakech».

## 1. What Google says (primary sources)

Rendering and links
- Googlebot crawls, then renders JavaScript in a separate, deferred queue; titles and descriptions set by JavaScript
  count. A canonical may be added by JavaScript only if the raw HTML has none or the same one.
  [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- Google discovers links only from `<a href>` elements; the rendering service clears cookies, `localStorage` and
  `sessionStorage` between page loads. [Fix Search-related JavaScript problems](https://developers.google.com/search/docs/crawling-indexing/javascript/fix-search-javascript)
- Dynamic rendering is "a workaround and not a recommended solution"; server-side rendering, static rendering or
  hydration are recommended. [Dynamic rendering](https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering)
- SPA soft 404s: redirect to a real 404 or add `noindex` on the error view; a `noindex` in the raw shell cannot be
  lifted by JavaScript. [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics),
  [Block indexing](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

Canonicals, robots, sitemaps
- Signals, strongest first: 301, `rel=canonical`, sitemap inclusion; never conflicting canonicals; robots.txt is not a
  canonicalisation tool. [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- `lastmod` is used only when accurate; `priority` and `changefreq` are ignored; 50 000 URLs / 50 MB per file.
  [Build a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- Image sitemaps keep only `image:image` / `image:loc`. [Image sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/image-sitemaps)

Languages
- One URL per language, reciprocal `hreflang` (+ `x-default`); do not switch content on cookies or browser language.
  [Localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions),
  [Multi-regional sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)
- Consequence for us: the English toggle (same URL, `localStorage`) is invisible to Google. Only French is indexed.

Structured data (what still earns something in 2026)
- Gallery of supported features: no FAQ, no HowTo, no sitelinks search box, no TouristTrip.
  [Search gallery](https://developers.google.com/search/docs/appearance/structured-data/search-gallery)
- FAQ rich results ended on 7 May 2026; vehicle listing markup was retired on 9 Sep 2025; the sitelinks search box in
  Nov 2024. [Search Central updates](https://developers.google.com/search/updates),
  [Sitelinks search box](https://developers.google.com/search/blog/2024/10/sitelinks-search-box)
- Product: merchant listings need one purchasable `Offer` with a price > 0; whether a rental qualifies is not stated, so
  stars and prices on vehicle pages are possible, not promised.
  [Product](https://developers.google.com/search/docs/appearance/structured-data/product),
  [Merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing)
- Reviews: no self-serving reviews; LocalBusiness review markup fits sites that collect reviews about *other*
  businesses (our agency pages). [Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)
- `AutoRental` is a valid LocalBusiness subtype ([schema.org](https://schema.org/AutoRental)); Event excludes trip
  packages and vouchers ([Event](https://developers.google.com/search/docs/appearance/structured-data/event)); the ItemList
  carousel only works for courses, movies, recipes and restaurants ([Carousel](https://developers.google.com/search/docs/appearance/structured-data/carousel));
  breadcrumbs are supported ([Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)).
- Organization logo: at least 112×112 px, crawlable. [Logo](https://developers.google.com/search/docs/appearance/structured-data/logo)

Images, titles, Core Web Vitals, Business Profile
- Descriptive `alt` and file names, `srcset`, never lazy-load the LCP image (`fetchpriority="high"`).
  [Google Images](https://developers.google.com/search/docs/appearance/google-images),
  [Lazy loading](https://web.dev/articles/browser-level-image-lazy-loading)
- Unique, descriptive titles in the page's language; descriptions unique per page.
  [Title links](https://developers.google.com/search/docs/appearance/title-link), [Snippets](https://developers.google.com/search/docs/appearance/snippet)
- Good at the 75th percentile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. [Web Vitals](https://web.dev/articles/vitals)
- Google Business Profile: online-only businesses and lead-generation agents are not eligible; partner agencies can
  have their own. [GBP guidelines](https://support.google.com/business/answer/13763036?hl=en)

## 2. Competitors (pages fetched 2026-11-03; rankings from a US index, indicative only)

| Site | City URL (FR) | Title pattern | What the page holds | FR/EN URLs |
|---|---|---|---|---|
| [DiscoverCars](https://www.discovercars.com/fr/morocco/marrakech) | `/fr/morocco/marrakech` | «Location de voiture à Marrakech de 7€/jour - Annulation GRATUITE» | price table, airport and station, traffic, tolls, day trips, nearby cities, agencies, dated FAQ (~14k words) | yes, hreflang |
| [Rentalcars](https://www.rentalcars.com/fr/city/ma/marrakech/) | `/fr/city/ma/marrakech/` | «Location Voiture Marrakech Pas Cher» | thin: search, airports, nearby, companies (~0.5k) | yes |
| [VIP Cars](https://www.vipcars.com/fr/car-rental/morocco/marrakech) | `/fr/car-rental/morocco/marrakech` | «Location Voiture Marrakech de USD 3.39/jour» | agencies compared, FAQ, nearby locations (~2k) | yes |
| [Carigami](https://www.carigami.fr/louer-casablanca.html) | `/louer-casablanca.html` | «Louer votre véhicule Casablanca \| Annulation gratuite» | prices, agencies, airport, station, licence, FAQ (~2.2k) | partial |
| [Localrent](https://localrent.fr/morocco/marrakech/) | `/morocco/marrakech/` | «Location de voiture à Marrakech pas cher» | requirements, driving, parking, pickup points, Q&A (~2.9k) | yes |
| [Auto Europe](https://www.autoeurope.fr/location-voiture-maroc/) | `/location-voiture-maroc/` | «Location de voiture Maroc - Meilleurs tarifs» | country page, pickup cities (~5k) | FR only |
| [Manawa](https://www.manawa.com/fr/destinations/2410-marrakech) | `/fr/destinations/2410-marrakech` | «Les meilleures activités à Marrakech» | list, reviews, FAQ, guides (~2.3k) | yes |
| [Headout](https://www.headout.com/fr/que-faire-a-city-marrakesh/) | `/fr/que-faire-a-city-marrakesh/` | «Expériences à Marrakech : Attractions, visites, activités» | best-of rows, reviews, nearby (~0.8k) | yes |
| [Fever](https://feverup.com/fr/marrakech-maroc) | `/fr/marrakech-maroc` | «Événements à Marrakech : Activités et choses à faire» | top 5, category rows (~2.3k) | yes |

GetYourGuide, Viator, Tripadvisor, Sixt, Klook and Civitatis refused the fetch (403/406). Every competitor that answered
serves its H1, copy, canonical and hreflang in the server HTML, with one clean path per city and language, a keyword
H1 «Location de voiture à {Ville}», a price or benefit hook in the title, an airport section, a visible FAQ and links
to nearby cities.

## 3. Audit of CarRent-Web

| # | Area | Finding | Severity |
|---|---|---|---|
| F1 | Internal links | Page-to-page navigation is `<button onClick={navigate}>`, not `<a href>`: vehicle cards (`components/cards/VehicleCard.tsx:36`), experience cards (`ExperienceCard.tsx:44`), destination tiles (`vehicles/components/home/Destinations.tsx:51`), the whole footer (`app/shell/Footer.tsx`), the header and universe switch (`DesktopHeader.tsx`, `UniverseSwitch.tsx`). From the home page Google can reach no vehicle, no experience and no city; discovery depends on the sitemap alone. | Critical |
| F2 | City landing pages | No URL targets «location voiture {ville}». City URLs are `/listings/listing-grid?city=Marrakech` (H1 + grid, no text). Experiences have one list URL (`/activities`), whose canonical stays `/activities` while its title follows the city in client state. | High |
| F3 | Raw HTML | `dist/index.html` is the same for every URL: one French title and description, no canonical, no Open Graph, empty `#root`. WhatsApp, Facebook, LinkedIn and X previews (no JavaScript) are generic and imageless; other crawlers see nothing. | High |
| F4 | Organization logo | `logo: /favicon.png`, 48 px (`features/content/seo.ts`), below Google's 112 px. | Medium |
| F5 | Retired markup | `WebSite` `SearchAction` (sitelinks search box, retired Nov 2024). | Low |
| F6 | Social image | No default `og:image` or `twitter:card`. | Medium |
| F7 | Soft 404 | Vehicle «plus disponible» and error states render no `noindex` (`VehiclePage.tsx:58-70`). | Medium |
| F8 | Sitemap | Lists `?city=` results URLs; no images; committed file has static pages only (regenerate at launch). | Medium |
| F9 | Performance | Entry chunk 865 KB (268 KB gzip): react-dom, react-router, zod, react-hook-form, date-fns, socket.io-client. Pages are lazy, but this chunk blocks the first render everywhere. | Medium |
| F10 | Images | Card photos have `alt` and `loading="lazy"`; destination photos are self-hosted WebP with `srcset`. Vehicle photo file names come from agency uploads. | OK |
| F11 | Headings | One `<h1>` per page. The home H1 «Votre Maroc, clés en main.» has no keyword (design; the landing pages carry the keywords). | Low |
| F12 | Canonicals, robots | Correct: canonical = real path, dated/filtered results collapse onto the city canonical (Decision 62), private pages `noindex`, robots.txt disallows private paths. | OK |
| F13 | Language | French only for crawlers (Decisions 19, 93, 95): «experiences in marrakech» has no English page to rank. | Medium |

## 4. Plan (council-reviewed, approved, built)

The `llm-council` review (5 advisors, peer review, chairman) agreed on: crawlable links first; dedicated city URLs;
canonical from `?city=` to them; head-only prerender as the main payoff of static generation; English later; thin copy
as the real ranking risk. It added: one typed city registry shared by routes, prerender, sitemap, footer and canonicals;
prerendered head tags must be *replaced* by the app, never duplicated; unknown slugs must not become soft-404 pages;
build tests; and an owner checklist, since only the owner can verify the host.

In this session (one commit per topic):

1. **City registry** (`src/features/landing/cities.ts`): slug, the search city name the API expects, airport (name,
   IATA), copy keys. The only list of landing cities.
2. **Small fixes:** Organization logo 512 px from the app icon; `sameAs` with the real profiles (Instagram, LinkedIn,
   X, App Store, Google Play); drop `SearchAction`; default `og:image` (1200×630) and `twitter:card`; `noindex` on the
   vehicle gone/error states; `fetchpriority="high"` and no lazy loading on the hero image.
3. **Crawlable links:** vehicle and experience cards, destination tiles, footer, header and universe switch become
   `<Link>` (real `<a href>`), visually identical (checked with `npm run visual`), never a link inside a button.
4. **French landing pages (new URLs, legacy ones untouched):** `/location-voiture/{marrakech|casablanca|rabat|tanger|fes|agadir}`
   and `/activites/marrakech`. Each: H1 «Location de voiture à {Ville}», ~300–400 words of city copy drafted for the
   owner's review, airport paragraph, 5 visible questions and answers (no FAQPage markup), the live vehicle (or
   experience) rail with links, «dès X MAD / jour» only from live data, the search button, links to the other cities
   and to the city's experiences; BreadcrumbList JSON-LD. Unknown slugs show the 404 page with `noindex`. Home
   (destination tiles) and footer link to the pages.
5. **Canonicals and sitemap:** `/listings/listing-grid?city=<one of the six>` (cars, no category) → canonical to its
   landing page; `/activities` stays the experiences hub (canonical `/activities`, it covers every city); the sitemap
   lists the landing pages instead of the `?city=` URLs.
6. **Head-only prerender** (post-build script, no network): `dist/<path>/index.html` for the home, the landing pages,
   `/activities` and the content pages, with that page's title, description, canonical, Open Graph and JSON-LD.
   `<Seo>` updates those static tags in place (as it already does for the description), so the DOM never holds two
   canonicals. Tests assert each file's tags and that the build makes no network call. If the host does not serve these
   files, the catch-all still serves the app (fail-safe); the owner checks it with `curl` at launch.
   A minimal static H1 and intro in `#root` only if time remains and it comes from the same code.
7. **Docs:** INVENTORY Decisions 108–111, CONVENTIONS §10, LAUNCH-CHECKLIST §7 and §9 (owner steps below).

Built as planned, with two choices made while building: the static file is `<path>.html` only (no `<path>/index.html`,
so the host cannot add a trailing-slash redirect to legacy URLs such as `/pages/faq`), and no static body (head only).

Done since (INVENTORY Decision 112): English `/en/car-rental/<slug>` and `/en/experiences/marrakech` with reciprocal
`hreflang` (fr, en, x-default = fr) in the rendered and static heads, listed in the sitemap.

Deferred (follow-ups): hub page
`/location-voiture-maroc`, motorbike and airport pages, more cities (Essaouira, Dakhla…), splitting the entry chunk
(F9), image sitemap.

Answers to the open questions: (a) head-only prerender now, static body later and only for landing pages; (b) canonical
`?city=` → landing page; (c) English deferred; (d) `/activites/marrakech` kept as a new French path next to the legacy
`/activities` hub, documented; the legacy `/activities/:categorySlug` keeps its own canonical; (e) cut the hubs, ItemList
expectations and English from this session; add the registry, soft-404 handling, head de-duplication, build tests and
the owner checklist.

## 5. What the owner must do outside the code

- **Copy review:** read and correct the city texts (they make factual claims about airports, delivery and deposits).
- **Hosting check at launch:** `curl -s https://cardnd.com/location-voiture/marrakech | grep -i canonical` must show the
  Marrakech canonical (not the home one); also check `/location-voiture/marrakech/` does not redirect elsewhere.
- **Google Search Console:** add the Domain property `cardnd.com` (DNS TXT record at Porkbun), submit
  `https://cardnd.com/sitemap.xml` after regenerating it from production, URL-inspect the seven landing pages and
  request indexing, watch "Pages" (soft 404, duplicates) and "Core Web Vitals" for 4–8 weeks. Note today's positions
  for the target queries as a baseline.
- **Bing Webmaster Tools:** import from Search Console (Bing renders JavaScript less reliably; the prerendered heads help).
- **Google Business Profile:** Cardnd itself is not eligible (online only). Ask partner agencies to keep their own
  profiles accurate and to link to their Cardnd agency page.
- **Links:** ask agencies, hotels and riads to link to the city pages; list Cardnd in Moroccan directories.
- **Social profiles:** confirm the `sameAs` list (Instagram, LinkedIn, X, App Store, Play); add a Facebook page if one exists.
