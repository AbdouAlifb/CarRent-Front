# ROUTES — route, navigation, chrome and SEO audit (P0-ROUTES)

Audited on 2026-10-23 against `redesign/route-vive` @ `ff332dd` (`CarRent-Front-rv`). Read-only. Paths below are relative to `CarRent-Front-rv/` unless they start with `CarRent-back/` or `specs/`. Line numbers are hints; re-locate by symbol.

Sources: `src/feature-module/router/{router.tsx,router.link.tsx,all_routes.tsx}`, `src/feature-module/feature.tsx`, `src/core/featureFlags.ts`, every page and chrome component named below, `src/scripts/generate-sitemap.mjs`, the committed `public/sitemap.xml`, `CarRent-back` email templates, and `specs/`.

## 0. How to read this file

### 0.1 Classification rule used

- **LIVE**: a user can reach the route through a LIVE surface (an inbound `navigate(` / `<Link to=` / `href=` / `all_routes.<key>` from a LIVE page or from the global chrome), through an external entry (backend e-mail, `specs/`, the sitemap), or the route is a redirect or infrastructure rule that the current behaviour depends on. Pages named in `PAGE-MAP.md` that call real APIs but have no inbound link are LIVE and tagged **orphan**.
- **DEAD**: no reachable entry from any LIVE surface, plus at least one of: demo or hard-coded data, a superseded flow, a developer test harness, or a registration that react-router never selects (**shadowed**).
- **Deviation from the agent definition (owner decision requested, §7 D-R1):** the definition lists "real API usage" as sufficient LIVE evidence. Three routes call real endpoints but are unreachable, absent from `PAGE-MAP.md`, and are superseded or test code: `/pages/booking-checkout/:carId`, `/pages/payment-test`, `/user/user-bookings`. They are classified DEAD here with that evidence quoted.

### 0.2 How react-router 6.30 resolves the duplicates

Branches are ranked by score; equal scores keep their flattening order (stable sort; `compareIndexes` returns 0 for non-siblings). Flattening follows JSX order, children before their parent. So, for two registrations of the same pattern, **the one registered first wins** and the other is **shadowed** (never rendered). This decides the layout of rows 10–14 versus rows 30, 33, 35 and 51.

### 0.3 Layout chrome (from `router.tsx`)

| Layout | Renders | Notes |
|---|---|---|
| `HeaderLayout` (`path="/"`) | `<Outlet/>` + `Progress` | No header or footer. Pages here render their own chrome (see §1 "layout" column). |
| `BookingDetailLayout` | `Header2` + Outlet + `Progress` + `Footer` | |
| `Header2PageLayout` | `Header2` + Outlet + `Progress` + `Footer` | |
| `ActivityDetailLayout` | `Header2` + Outlet + `Progress` + `ActivityMiniFooter` | Registered only when `ACTIVITIES_ENABLED`. No `ToastContainer` in this chrome. |
| `ActivityLayout` (`/activities`) | `HeaderActivities` + Outlet + `Progress` + `Footer` | Registered only when `ACTIVITIES_ENABLED`. |
| `PageLayout` (`/pages`, `/blog`, `/listings`) | `Header` + Outlet + `Progress` + `Footer` | `Header` includes `AppBanner` and `SearchNav`. |
| `UserLayout` (`/user`) | `Header` + Outlet + `Progress` + `Footer` | |
| none (`<Route path="/">` without element) | Outlet only | Auth, error, maintenance, coming-soon pages: no chrome, no `Progress`. |

Global, above `<Routes>` on every route: `ChatInboxProvider` and `ChatBubble` (`router.tsx:94-95`). Above the router (`src/index.tsx`): `ScrollToTop`, `MetaPixelBoot`. `Feature` (`feature.tsx:30-32`) dispatches `set_is_mobile_sidebar(false)` in an effect keyed on the global `location` (the `useLocation` line is commented out, so it reads `window.location`, which is a stable object: the effect effectively runs once).

## 1. Route table

`flag` is empty when the route is always registered. "Shadowed" means another registration of the same pattern wins (§0.2). `guard` describes the page's own behaviour; there is no route-level guard component anywhere.

| # | path | params | element (file) | layout (+ chrome the page renders itself) | guard | flag | class | evidence | RV id |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `/` | — | `HomeOne` (`home/home-one/home-one.tsx`) | HeaderLayout; page renders `Header` (499) + `Footer` (745) | none. Wishlist heart → `/authentication/register` for guests (399) | | LIVE | `CategoryToggle.tsx:232`, `footer.tsx:65,72,121`, logo links in `header.tsx:93`, `header2.tsx:62`; sitemap `generate-sitemap.mjs:40` | `home` |
| 2 | `/Yacht` | — | `HomeTwo` (`home/home-two/home-two.tsx`) | HeaderLayout; page renders `HeaderTwo`/`FooterTwo` | none | | DEAD | only inbound links are `home-two/header-two.tsx:129`, `home-three/header-three.tsx:80` (both DEAD); template demo data, no `/api/` call | legacy-only (D10) |
| 3 | `/Motors` | — | `HomeThree` (`home/home-three/home-three.tsx`) | HeaderLayout; page renders `Header` + `FooterThree` | none | | DEAD | only `header-two.tsx:138`, `header-three.tsx:89`; template demo data, no `/api/` call | legacy-only (D10) |
| 4 | `/` | — | `Navigate to="/"` (`router.link.tsx:81-84`) | HeaderLayout | — | | DEAD | shadowed by row 1 (same pattern, registered earlier); a self-redirect that never renders | legacy-only |
| 5 | `/*` (registered as `*`) | — | `Navigate to="/"` (`router.link.tsx:85-88`) | HeaderLayout | — | | LIVE | catch-all for every unmatched URL, including `/agency/:x`, `/pages/gallery`, `/user/reservations` and `/index` (the login/sign-up default redirect). Behaviour pinned by `specs/architecture/auth-and-roles.md:66` and `router/__tests__/userRoutes.test.tsx` | `errors` (redirect unchanged) |
| 6 | `/contact-us` | — | `Contact` (`contact/contact.tsx`) | HeaderLayout; page renders `Header2` (302) + `Footer` (568) | none | | LIVE | `footer.tsx:175`, `ActivityBookingSuccess.tsx:414`; sitemap `generate-sitemap.mjs:41`; `POST /api/send-email` (262) | legacy-only (D9: own header inside the page) |
| 7 | `/join-us` | — | `BecamePartner` (`pages/bacamepartner.tsx`) | HeaderLayout; page renders `Header2` (265) + `Footer` (500) | page public; opening the partner form requires auth → `navigate("/authentication/login", {state:{from}})` (132, 178) | | LIVE | `header.tsx:144`, `footer.tsx:145`, `profile.tsx:430,489` | `partner` |
| 8 | `/user/user-profile/profile` | — | `UserProfile` (`user/user-profile/profile.tsx`) | HeaderLayout; page renders `Header2` (352) + `Footer` (818) | redirect `/` (replace) when `!isAuthenticated \|\| !client` (95-98) | | LIVE | `header.tsx:264`, `header2.tsx:220`, `HeaderActivities.tsx:148`, `footer.tsx:83` (mobile bar) | `profile` |
| 9 | `/user/reservationsHistory` | — | `ReservationsHistory` (`user/reservationsHistory.tsx`) | HeaderLayout; page renders `Header2` (678) + `Footer` (1056) | redirect `/` when unauthenticated (272-276); no stored token or 401 → `navigate(all_routes.login, {replace, state:{from}})` (326-333, 384-391) | | LIVE | `header.tsx:274`, `header2.tsx:236`, `HeaderActivities.tsx:153`, `booking-success.tsx:653`, `ActivityBookingSuccess.tsx:144,256,395`, `profile.tsx:345,567`; e-mail `CarRent-back/utiles/email/templates/reservationConfirmed.fr.js:106` | `trips` |
| 10 | `/pages/booking-detail/:carId` | `carId` (not read by the page: no `useParams`) | `BookingDetail` (`booking/booking-detail.tsx`) | BookingDetailLayout | no route guard. Sign-in is forced upstream by `AuthGate allowGuest={false}` on the vehicle page (`listingDetails.tsx:3148`). Expired stored token at submit → `redirectToLogin()` (726-733). Depends on `ReservationContext` (`localStorage.draftReservation`): with no draft, `reservationData.car` is `null` and the render dereferences `reservationData.car.city` (1341) → uncaught TypeError; there is no ErrorBoundary in `src/` | | LIVE | `listingDetails.tsx:777` `navigate(\`/pages/booking-detail/${carId}\`)` | `checkout` |
| 11 | `/pages/booking-success` | — | `BookingSuccess` (`booking/booking-success.tsx`) | BookingDetailLayout | renders `Loading...` forever when `reservationData.car` is empty (139-141) | | LIVE | `booking-detail.tsx:742,796,2263` | `confirm` |
| 12 | `/pages/terms-condition` | — | `TermsCondition` (`pages/termscondition/termscondition.tsx`) | Header2PageLayout | none | | LIVE | `footer.tsx:180`, `ActivityMiniFooter.tsx:11`, `booking-detail.tsx:1758` | `content` |
| 13 | `/pages/privacy-policy` | — | `PrivacyPolicy` (`pages/privacypolicy/privacypolicy.tsx`) | Header2PageLayout | none | | LIVE | `footer.tsx:185`, `MarketingConsentModal.tsx:214` | `content` |
| 14 | `/user/user-wishlist` | — | `UserWishList` (`user/wishlist/userwishlist.tsx`) | Header2PageLayout | none: guests see empty lists (34-40); heart click as guest → `/authentication/register` (67) | | LIVE | `header.tsx:259`, `header2.tsx:212`, `HeaderActivities.tsx:143`, `profile.tsx:346,642` | `favs` |
| 15 | `/user/user-messages` | — | `UserMessages` (`user/usermessages.tsx`) | Header2PageLayout | redirect `/` when unauthenticated (174-178) | | LIVE | `header.tsx:285`, `header2.tsx:245` (only when the client has ≥1 conversation); e-mails `reservationConfirmed.fr.js:114`, `CarRent-back/services/chatNotificationService.js:467`; `specs/modules/chat/01-agency-channel.md:65` | `messages` |
| 16 | `/user/user-reviews` | — | `UserReview` (`user/userreview.tsx`) | Header2PageLayout | redirect `/` when unauthenticated (133-137) | | LIVE | `header.tsx:269`, `header2.tsx:228`, `profile.tsx:347` | `reviews` (no mockup; PAGE-MAP: profile patterns) |
| 17 | `/activities/:citySlug/:activitySlug/:publicId` | `citySlug`, `activitySlug` (display only), `publicId` (lookup key) | `ActivityDetails` (`activities/ActivityDetails.tsx`) | ActivityDetailLayout | none to view; wishlist and «Réserver» open `ActivityAuthModal` (`requireAuth`, 113-117) | `ACTIVITIES_ENABLED` | LIVE | `ActivityCard.tsx:41` via `activityDetailPath()`; sitemap (8 URLs in `public/sitemap.xml`, `generate-sitemap.mjs:99`); `specs/modules/activities` (3 mentions of the pattern) | `expDetail` |
| 18 | `/activities/details/:id` | `id` (Mongo id) | `ActivityDetails` | ActivityDetailLayout | as row 17. Replaces the URL with the canonical public path when the activity has a `publicId` (82-85) | `ACTIVITIES_ENABLED` | LIVE | `activityRouteUtils.ts:20-21` (path for records without `publicId`); kept for legacy links (`router.link.tsx:144-145`) | `expDetail` |
| 19 | `/activities/checkout/:id` | `id` (activity id) | `ActivityBookingCheckout` (`activities/ActivityBookingCheckout.tsx`) | ActivityDetailLayout | submit requires auth: opens `ActivityAuthModal` (255, 817) | `ACTIVITIES_ENABLED` | LIVE | `ActivityDetails.tsx:138` | `expCheckout` |
| 20 | `/activities/booking-success/:id?` | `id` optional (reservation id) | `ActivityBookingSuccess` (`activities/ActivityBookingSuccess.tsx`) | ActivityDetailLayout | fetches with `axiosAuth` (106); not-found view when nothing loads | `ACTIVITIES_ENABLED` | LIVE | `ActivityBookingCheckout.tsx:312,841` | `expDone` |
| 21 | `/pages/aboutUs` | — | `AboutUs` (`pages/aboutus.tsx`) | PageLayout | none | | LIVE | `footer.tsx:126`; sitemap `generate-sitemap.mjs:43` | `content` |
| 22 | `/pages/agency/:agencyName` (registered as `agency/:agencyName` under `/pages`) | `agencyName` | `Agency` (`agency/agency.tsx`) | PageLayout (Header + Footer); the page renders **no** header of its own | none | | LIVE (orphan) | real APIs `GET /api/agencies/name/:name`, `/api/agency/:name`, `/api/wishlist` (92-157); **no inbound link** anywhere in `src/` or `CarRent-back`; not in the sitemap. `agencyroutes` (`/agency/:agencyName`) is commented out in `router.tsx:32`, so `/agency/x` hits row 5 | `agency` — legacy-only per PAGE-MAP, but PAGE-MAP's reason is wrong (see §7 D-R2) |
| 23 | `/pages/faq` | — | `Faq` (`pages/faq/faq.tsx`) | PageLayout | none | | LIVE | sitemap `generate-sitemap.mjs:42` and `public/sitemap.xml`; no in-app link from a LIVE page (only `header-three.tsx:358`) | `content` |
| 24 | `/pages/booking-checkout/:carId` | `carId` | `BookingCheckout` (`booking/booking-checkout.tsx`) | PageLayout | — | | DEAD | calls `/api/client/cars/:id`, `/api/agencies/:id`, but the only LIVE caller is `listing-grid.tsx:553`, inside `handleRentNow`, passed as `onRentNow` (907) to `CarCards`, whose props (`CarCards.tsx:30-34`) do not include it: never invoked. Other callers are DEAD (`booking-addon.tsx:158,773`, `listing-list.tsx:54`). Superseded flow (PROJECT-CONTEXT §4) | legacy-only (D10) |
| 25 | `/pages/booking-checkout/:carId` | `carId` | `Gallerys` (`pages/gallery.tsx`) | PageLayout | — | | DEAD | shadowed by row 24 (duplicate registration, `router.link.tsx:181-184`) | legacy-only |
| 26 | `/pages/booking` | — | `Booking` (`booking/booking.tsx`) | PageLayout | — | | DEAD | `listingDetails.tsx:3131` is inside the template modal `#pages_edit` (3029) that nothing opens (no `data-bs-target` in the file); `header-three.tsx:306`. Demo data, no API | legacy-only (D10) |
| 27 | `/pages/invoice-details` | — | `InvoiceDetails` (`booking/invoice.tsx`) | PageLayout | — | | DEAD | only `header-three.tsx:313`; demo data, no API | legacy-only (D10) |
| 28 | `/pages/our-team` | — | `OurTeam` (`pages/ourteam/ourTeam.tsx`) | PageLayout | — | | DEAD | only `header-three.tsx:374`; demo data | legacy-only (D10) |
| 29 | `/pages/testimonial` | — | `Testimonials` (`pages/testimonial/testimonials.tsx`) | PageLayout | — | | DEAD | only `home-two.tsx:2431`, `header-three.tsx:383`; demo data | legacy-only (D10) |
| 30 | `/pages/terms-condition` | — | `TermsCondition` | PageLayout | — | | DEAD | shadowed by row 12 | legacy-only |
| 31 | `/pages/booking-addon` | — | `BookingAddon` (`booking/booking-addon.tsx`) | PageLayout | — | | DEAD | no inbound link (breadcrumb pattern match only, `breadcrumbs.tsx:74`); demo data | legacy-only (D10) |
| 32 | `/pages/booking-checkout` | — | `BookingCheckout` | PageLayout | — | | DEAD | only `header-three.tsx:295`; without `:carId` the page has no vehicle to load | legacy-only (D10) |
| 33 | `/pages/booking-detail/:carId` | `carId` | `BookingDetail` | PageLayout | — | | DEAD | shadowed by row 10 (the same component, but never selected, so never under `PageLayout`) | legacy-only |
| 34 | `/pages/payment-test` | — | `PaymentTest` (`booking/payment-test.tsx`) | PageLayout | none | | DEAD | developer harness: header comment "NOT wired into the real booking flow" (27-29); calls `GET /api/payments/config` and **`POST /api/payments/create-intent`** (97, 118); no inbound link; documented as a test page in `specs/modules/payments/00-overview.md:28` | legacy-only (D10) — see §7 risk |
| 35 | `/pages/booking-success` | — | `BookingSuccess` | PageLayout | — | | DEAD | shadowed by row 11 | legacy-only |
| 36 | `/blog` | — | `BlogList` (`blog/bloglist.tsx`) | PageLayout | none | | LIVE (orphan) | real API `GET /api/blogs` (22); no inbound link from a LIVE page (only `header-two.tsx:168`, `header-three.tsx:439`); not in the sitemap | `content` |
| 37 | `/blog/blog-grid` | — | `BlogGrid` (`blog/bloggrid.tsx`) | PageLayout | — | | DEAD | only `home-two.tsx:2791…2940`, `header-three.tsx:448`; demo data, no API | legacy-only (D10) |
| 38 | `/blog/blog-details/:blogId` | `blogId` | `BlogDetails` (`blog/blogdetails.tsx`) | PageLayout | none | | LIVE (orphan) | `bloglist.tsx:54,73,87,94`; `GET /api/blogs/:id` (14) | `content` |
| 39 | `/listings/listing-grid/:categorySlug?` | `categorySlug` optional | `ListingGrid` (`listings/listing-grid.tsx`) | PageLayout | none; wishlist as guest → `/authentication/register` (582) | | LIVE | `searchNav.tsx:347`, `CityCarRow.tsx:131`, `home-one.tsx:640`, `footer.tsx:116`, `AvailableCarsModal.tsx:112`, `listingDetails.tsx:1405`, `profile.tsx:344,582,657`, `userwishlist.tsx:146`, `VehicleCrossSellRow.tsx:37`, `ActivityBookingSuccess.tsx:441`; sitemap (11 URLs) | `results` |
| 40 | `/listings/listing-details/:id` | `id` (car or bike id) | `ListingDetailsRouter` (`listings/ListingDetailsRouter.tsx`) → `ListingDetails` or `MotoListingDetails` (a thin wrapper around `ListingDetails`) | PageLayout | none to view; «Réserver» → `AuthGate allowGuest={false}` (3148) | | LIVE | `CarCard.tsx:101`, `MotoCard.tsx:114`, `AvailableCarsModal.tsx:83`, `booking-detail.tsx:2222`, `profile.tsx:671`, `userreview.tsx:333`, `VehicleCrossSellRow.tsx:36`; sitemap (`generate-sitemap.mjs:71`) | `vehicle` |
| 41 | `/listings/listing-map` | — | `ListingMap` (`listings/listing-map.tsx`) | PageLayout | — | | DEAD | only `header-three.tsx:125`; 2,400 lines of demo data, no API | legacy-only (D10) |
| 42 | `/activities/:categorySlug?` | `categorySlug` optional, **ignored** by the page (no `useParams` in `ActivityGrid.tsx`) | `ActivityGrid` (`activities/ActivityGrid.tsx`) | ActivityLayout | none to view; wishlist opens `ActivityAuthModal` | `ACTIVITIES_ENABLED` | LIVE | `CategoryToggle.tsx:20`, `ActivityDetails.tsx:257`, `ActivitySearchNav.tsx:92`, `CityActivityRow.tsx:54`, `ActivityCategoryStrip.tsx:81`, `userwishlist.tsx:171`, `ActivityBookingSuccess.tsx:463`; sitemap `generate-sitemap.mjs:44` | `exp` |
| 43 | `/activities/*` | — | `Navigate to="/" replace` (`router.tsx:154`) | none | — | `!ACTIVITIES_ENABLED` | LIVE (inactive in production) | the kill-switch redirect documented in `featureFlags.ts:7-11`; production builds with the flag ON (the committed `public/sitemap.xml` contains `/activities`) | legacy-only (redirect, no view) |
| 44 | `/user/user-dashboard` | — | `UserDashboard` (`user/userdashboard.tsx`) | UserLayout | — | | DEAD | only from DEAD pages (`dashboard-menu.tsx:30`, `user-booking-upcoming.tsx:531`, `header-three.tsx:152`); demo data | legacy-only (D10) |
| 45 | `/user/user-settings` | — | `UserSettings` | UserLayout | — | | DEAD | only `settingssidebar.tsx:20`, `dashboard-menu.tsx:100`, `header-three.tsx:215`; demo | legacy-only (D10) |
| 46 | `/user/user-integration` | — | `UserIntegration` | UserLayout | — | | DEAD | only `settingssidebar.tsx:40`, `dashboard-menu.tsx:100`; demo | legacy-only (D10) |
| 47 | `/user/user-security` | — | `UserSecurity` | UserLayout | — | | DEAD | only `settingssidebar.tsx:25`, `core/data/modals/change*.tsx`; demo | legacy-only (D10) |
| 48 | `/user/user-preferences` | — | `UserPreferences` | UserLayout | — | | DEAD | only `settingssidebar.tsx:30`; demo | legacy-only (D10) |
| 49 | `/user/user-notifications` | — | `UserNotification` | UserLayout | — | | DEAD | only `settingssidebar.tsx:35`; demo | legacy-only (D10) |
| 50 | `/user/user-wallet` | — | `UserWallet` | UserLayout | — | | DEAD | only `userdashboard.tsx:117`, `dashboard-menu.tsx:82`, `header-three.tsx:197`; demo | legacy-only (D10) |
| 51 | `/user/user-wishlist` | — | `UserWishList` | UserLayout | — | | DEAD | shadowed by row 14 | legacy-only |
| 52 | `/user/user-payment` | — | `UserPayment` | UserLayout | — | | DEAD | only `userdashboard.tsx:140`, `dashboard-menu.tsx:91`, `header-three.tsx:206`; demo | legacy-only (D10) |
| 53 | `/user/user-booking-cancelled` | — | `UserBookingCancelled` | UserLayout | — | | DEAD | only from other DEAD `user-booking-*` / calendar pages; demo | legacy-only (D10) |
| 54 | `/user/user-booking-cancelled` | — | `UserBookingCancelled` | UserLayout | — | | DEAD | duplicate of row 53 (shadowed) | legacy-only |
| 55 | `/user/user-bookings` | — | `UserBookings` (`user/userbookings.tsx`) | UserLayout | — | | DEAD | calls `GET /api/reservations/client` (38) but is reachable only from DEAD pages (`header-three.tsx:161`, `user-booking-*`, calendars); superseded by row 9 | legacy-only (D10) |
| 56 | `/user/user-booking-upcoming` | — | `UserBookingUpcoming` | UserLayout | — | | DEAD | only from DEAD pages; demo | legacy-only (D10) |
| 57 | `/user/user-booking-complete` | — | `UserBookingComplete` | UserLayout | — | | DEAD | only from DEAD pages; demo | legacy-only (D10) |
| 58 | `/user/user-booking-cancelled` | — | `UserBookingCancelled` | UserLayout | — | | DEAD | duplicate of row 53 (shadowed) | legacy-only |
| 59 | `/user/user-booking-inprogress` | — | `UserBookingInprogress` | UserLayout | — | | DEAD | only from DEAD pages; demo | legacy-only (D10) |
| 60 | `/user/bookings-calendar` | — | `BookingCalendar` | UserLayout | — | | DEAD | only self-link `bookings-calendar.tsx:63`; demo | legacy-only (D10) |
| 61 | `/user/booking-complete-calendar` | — | `BookingCompleteCalendar` | UserLayout | — | | DEAD | no inbound link at all; demo | legacy-only (D10) |
| 62 | `/user/booking-cancelled-calendar` | — | `BookingCancelledCalendar` (`user/booking.cancelled-calendar.tsx`) | UserLayout | — | | DEAD | only self-link (57); demo | legacy-only (D10) |
| 63 | `/user/booking-inprogress-calendar` | — | `BookingInprogressCalendar` | UserLayout | — | | DEAD | only self-link (57); demo | legacy-only (D10) |
| 64 | `/user/booking-upcoming-calendar` | — | `BookingUpcomingCalendar` | UserLayout | — | | DEAD | only from DEAD calendar pages; demo | legacy-only (D10) |
| 65 | `/authentication/register` | — | `SignUp` (`authentication/signup.tsx`) | none | none | | LIVE | `header.tsx:247`, `header2.tsx:199`, `login.tsx:155`, `home-one.tsx:399`, `listing-grid.tsx:582`, `userwishlist.tsx:67`, `AvailableCarsModal.tsx:65` | `auth` |
| 66 | `/authentication/login` | — | `Login` (`authentication/login.tsx`) | none | none | | LIVE | `header.tsx:242`, `header2.tsx:193`, `footer.tsx:90`, `signup.tsx:156`, `sessionExpiry.ts:46` (hard redirect on 401), `reservationsHistory.tsx:330`, `bacamepartner.tsx:132`, `forgotpassword.tsx:22`, `resetpassword.tsx:72`; `specs/architecture/auth-and-roles.md:66` | `auth` |
| 67 | `/authentication/forgot-password` | — | `ForgotPassword` | none | none | | LIVE | `login.tsx:201` | `auth` |
| 68 | `/authentication/reset-password` | — (query `token`, `id`) | `ResetPassword` | none | none | | LIVE (orphan) | named in PAGE-MAP (`auth`, D9). **No inbound link**: the client reset e-mail sends a 6-digit code, not a link (`CarRent-back/controllers/clientauthController.js:990-1000`), and the page posts `{clientId, token, password}` while the endpoint reads `{clientId, code, password}` (`clientauthController.js:1066`). The flow cannot complete today (§7) | `auth` |
| 69 | `/pages/error-404` | — | `Error404` | none | — | | DEAD | only `header-three.tsx:329`; the catch-all (row 5) redirects home instead of here; static | `errors` in PAGE-MAP (conflict, §7 D-R3) |
| 70 | `/pages/error-500` | — | `Error500` | none | — | | DEAD | only `header-three.tsx:338`; nothing redirects here on error | `errors` in PAGE-MAP (conflict, §7 D-R3) |
| 71 | `/pages/maintenance` | — | `Maintenance` | none | — | | DEAD | only `header-three.tsx:412`; static | `errors` in PAGE-MAP (conflict, §7 D-R3) |
| 72 | `/pages/coming-soon` | — | `ComingSoon` | none | — | | DEAD | only `header-three.tsx:421`; static template | legacy-only (D10) |
| 73 | `/sitemap.xml` | — | `Navigate to="/sitemap.xml" replace` (`router.tsx:166`) | none | — | | LIVE (infrastructure) | the static host serves `public/sitemap.xml` before the SPA. If reached by client-side navigation, the route redirects to itself on every render (loop); no in-app link reaches it | legacy-only (no view) |
| 74 | `/robots.txt` | — | `Navigate to="/robots.txt" replace` (`router.tsx:167`) | none | — | | LIVE (infrastructure) | same as row 73 with `public/robots.txt` | legacy-only (no view) |

**Counts:** 74 registrations. **LIVE 32** (4 orphan: rows 22, 36, 38, 68; row 23 is reachable only from the sitemap; 1 redirect inactive in production: row 43; 1 catch-all redirect: row 5; 2 infrastructure: rows 73-74), **DEAD 42** (8 of them shadowed or duplicate registrations: rows 4, 25, 30, 33, 35, 51, 54, 58). Distinct LIVE user-facing page patterns: 28.

**Parent routes (no own page):** `path="/"` HeaderLayout (`router.tsx:97`), pathless BookingDetailLayout (102), pathless Header2PageLayout (106), pathless ActivityDetailLayout (124, flag), `/pages` (132), `/blog` (137), `/listings` (142), `/activities` (148, flag), `/user` (156), `path="/"` auth group with no element (161). A bare `/pages`, `/listings`, `/user` URL matches no child and falls to row 5.

**Duplicates:** `booking-checkout/:carId` ×2 (rows 24-25); `/pages/booking-detail/:carId` ×2 (10, 33); `/pages/booking-success` ×2 (11, 35); `/pages/terms-condition` ×2 (12, 30); `/user/user-wishlist` ×2 (14, 51); `/user/user-booking-cancelled` ×3 (53, 54, 58); `/` ×2 (1, 4).

**Not registered although named in `all_routes`:** `gallery` `/pages/gallery` (the `Gallerys` element is bound only to the shadowed row 25), `invoice` (same string as `invoiceDetails`, row 27), `agency` `/agency` (commented out), `routes.pricing` and `routes.listingList` (used by `breadcrumbs.tsx`/`pricing.tsx` but absent from `all_routes`, so `undefined`).

## 2. Navigation graph (grouped by RV page)

Format: source `file:line` → target, with query and state. "chrome" rows apply on every page that renders that chrome (§4).

### Global chrome
- `header.tsx:93,102`, `header2.tsx:62,76`, `HeaderActivities.tsx:37,50` logo → `/`
- `CategoryToggle.tsx:232` → `/`; `CategoryToggle.tsx:20` → `/activities` (Link only when `ACTIVITIES_ENABLED`, otherwise a disabled `div`)
- `header.tsx:144` → `/join-us` (when `partnerStatus !== 'approved'`, guests included); `header.tsx:170-196` → external `dashboardUrl` (`target=_blank`, when approved)
- Account menu (`header.tsx`, `header2.tsx`, `HeaderActivities.tsx`): guest → `/authentication/login`, `/authentication/register`; authed → `/user/user-wishlist`, `/user/user-profile/profile`, `/user/user-reviews` (not in HeaderActivities), `/user/reservationsHistory`, `/user/user-messages` (only when `conversations.length > 0`; not in HeaderActivities); «Déconnexion» calls `AuthContext.logout()` (no navigate).
- `SearchNav` submit `searchNav.tsx:347` → `/listings/listing-grid?city=&startDate=&returnDate=&pickupTime=&returnTime=&seats=&transmission=&fuelType=&freeDelivery=` (each key only when set; `city` required) + `trackStd("Search")`
- `ActivitySearchNav.tsx:92` → `/activities?city=&date=`
- `footer.tsx` desktop: `/listings/listing-grid` (116), `/` (121), `/pages/aboutUs` (126), `/join-us` (145), `/contact-us` (175), `/pages/terms-condition` (180), `/pages/privacy-policy` (185), `tel:+212708282195` (204, via `<Link to>`), `mailto:contact@openlluna.com` (212, displayed text `contact.cardnd@gmail.com`), `#` payment icons (281, 290), external Open Lluna, Facebook, Instagram, X.
- `footer.tsx` mobile bar (≤ 992 px): `/` (65), `/` (72), `/user/user-profile/profile` (83, authed) or `/authentication/login` (90, guest)
- `ActivityMiniFooter.tsx:11` → `/pages/terms-condition`
- `AppBanner.tsx:47` → `window.location.href` = App Store `apps.apple.com/ma/app/cardnd/id6754260216` or Play `com.openlluna.cardnd`
- `MarketingConsentModal.tsx:214` → `<a href="/pages/privacy-policy">` (full page load)
- `sessionExpiry.ts:46` (axios 401 interceptor, booking-detail) → hard `window.location.href = /authentication/login?session=expired&redirect=<path+search>`
- `ChatBubble` / `ChatInboxContext.openThread`: no route change (opens the bubble on a thread)

### `home` (`/`)
- `CarCard.tsx:101`, `MotoCard.tsx:114` → `/listings/listing-details/:id` + **current `location.search` appended** (empty on home, the search query on results)
- `CityCarRow.tsx:131` → `/listings/listing-grid?city=<city>`
- `home-one.tsx:640` category chips → `/listings/listing-grid/<cat.slug>` + `?type=bikes` when the Motos tab is active
- `home-one.tsx:399` wishlist as guest → `/authentication/register`
- `HeroBanner`: no navigation. `ActivitiesTeaser` (`all_routes.activities`) is **not rendered anywhere** (no `<ActivitiesTeaser` in `src/`).

### `results` (`/listings/listing-grid/:categorySlug?`)
- `listing-grid.tsx:842` category chips → `/listings/listing-grid/<slug | name-lowercased-hyphenated>`
- `listing-grid.tsx:924,948,986` pagination `<Link to="?page=N">` with `preventDefault`: page is local state, the URL does not change
- cards (`CarCards` → `CarCard`/`MotoCard`) → `/listings/listing-details/:id` + the current query string
- `listing-grid.tsx:582` wishlist as guest → `/authentication/register`
- `listing-grid.tsx:553-556` `handleRentNow` → `/pages/booking-checkout/:carId` with `state` `{startDate, returnDate, pickupTime, returnTime}` or `/authentication/login` with `state.from`: **never called** (see row 24)

### `vehicle` (`/listings/listing-details/:id`)
- `listingDetails.tsx:777` → `/pages/booking-detail/:carId` after `setReservationData({car, bike?, vehicleType?, rentalType:"pickup", sameReturnLocation:true, startDate, returnDate, pickupTime, returnTime, totalPrice, discountMeta?})` (754-774) — no router state, the context (persisted in `localStorage.draftReservation`) is the carrier
- `listingDetails.tsx:1405` (unavailable banner) `<a href>` → `/listings/listing-grid?city=&startDate=&returnDate=&pickupTime=&returnTime=` (full page load)
- `AvailableCarsModal.tsx:83` → `/listings/listing-details/:id?city=&startDate=&returnDate=&pickupTime=&returnTime=`; `:112` → `/listings/listing-grid?<same>`; `:65` wishlist guest → `/authentication/register`
- `AuthGate` (3148): in-page auth, then resumes the reservation via `resumeReserveRef`; no navigation

### `checkout` (`/pages/booking-detail/:carId`)
- `booking-detail.tsx:742` (non-online path, after 900 ms), `:796` (`zeroFee`), `:2263` (PaymentModal `onPaid`) → `/pages/booking-success` with `state: {reservation}`
- `booking-detail.tsx:2222` car sheet → `/listings/listing-details/:carId?startDate=&returnDate=&pickupTime=&returnTime=` (times default `12:00`)
- `booking-detail.tsx:1758` → `/pages/terms-condition` (`target=_blank`)
- `booking-detail.tsx:732` → `redirectToLogin(pathname+search)`
- `booking-detail.tsx:2479-2580` `#sign_in_modal` (links to `/authentication/forgot-password`, `/`, `/authentication/register`): **DEAD block**, no element opens it (`sign_in_modal` appears only here and in `booking.scss:1515`)
- `useLeaveCheckoutGuard.ts:77-101`: `history.pushState` / `history.back()` back-button guard
- `PaymentModal.tsx:83`: Stripe `return_url = window.location.href`

### `confirm` (`/pages/booking-success`)
- `booking-success.tsx:653` → `/user/reservationsHistory`; `:685` (exit modal) → `/`; `tel:` (491); WhatsApp `wa.me/212708282195?text=…` (497); `.ics` download (236-255)
- `booking-success.tsx:106-112`: back-button trap (`pushState` + `popstate` → exit modal)

### `trips` (`/user/reservationsHistory`)
- `reservationsHistory.tsx:721` → `/`; `:274` guard → `/` (replace); `:330,387` → `/authentication/login` (replace, `state.from`)
- `reservationsHistory.tsx:962` → `openThread(conversationId)` (bubble, no route change)
- voucher PDF download (`/api/client/activity-reservations/:id/voucher.pdf`, 639)

### `profile` (`/user/user-profile/profile`)
- `profile.tsx:466` quick actions (343-347) → `/listings/listing-grid`, `/user/reservationsHistory`, `/user/user-wishlist`, `/user/user-reviews`
- `:430,489` → `/join-us`; `:422,477` → external `dashboardUrl`; `:567` → `/user/reservationsHistory`; `:582,657` → `/listings/listing-grid`; `:642` → `/user/user-wishlist`; `:671` → `/listings/listing-details/:id`; `:786` `tel:`; `:792` WhatsApp; `:97` guard → `/` (replace, `state.from = location`)

### `favs` (`/user/user-wishlist`)
- `userwishlist.tsx:146` → `/listings/listing-grid`; `:171` → `/activities`; cards → `/listings/listing-details/:id` (CarCards) and `activityDetailPath()` (ActivityCard); `:67` guest heart → `/authentication/register`

### `messages` (`/user/user-messages`)
- `usermessages.tsx:176` guard → `/` (replace). No outbound links.

### `reviews` (`/user/user-reviews`)
- `userreview.tsx:333` → `/listings/listing-details/:carId`; `:135` guard → `/` (replace)

### `partner` (`/join-us`)
- `bacamepartner.tsx:132,178` → `/authentication/login` with `state: {from: location.pathname}`; `:481` → `/`

### `auth`
- `login.tsx:55,131` → `redirectTo` = `location.state.from` ‖ `?redirect=` ‖ `"/index"` (unregistered → row 5 → `/`)
- `login.tsx:155` → `/authentication/register?redirectTo=<redirectTo>`; `:201` → `/authentication/forgot-password`; `:82,98` → `/`
- `signup.tsx:53,134` → `?redirectTo=` ‖ `"/index"`; `:156` → `/authentication/login`; `:85,101` → `/`
- `forgotpassword.tsx:22` → `/authentication/login` after the request; `:35,49` → `/`
- `resetpassword.tsx:72` → `/authentication/login` 3 s after success; `:85,101` → `/`; `:176` → `/authentication/login`

### `exp` (`/activities/:categorySlug?`)
- `ActivityCard.tsx:41` → `activityDetailPath()` = `/activities/:citySlug/:activitySlug/:publicId`, or `/activities/details/:id` when the record has no `publicId`
- `ActivityGrid.tsx:209` filter apply → `/activities?<current query with categoryId set or deleted>`; `:261`, `CityActivityRow.tsx:54` → `/activities?city=<city>`; `ActivityCategoryStrip.tsx:81` (only when `ACTIVITY_CATEGORIES_VISIBLE`) → `/activities?categoryId=<id>`
- `VehicleCrossSellRow.tsx:84` → `/`; `:96` → `/listings/listing-details/:id` (cars) or `/listings/listing-grid?city=<city>` (bikes)
- `ActivitySearchNav.tsx:236` dispatches `cardnd:open-activity-filters` (listened by `ActivityGrid.tsx:113`)

### `expDetail`
- `ActivityDetails.tsx:84` canonical replace → `<canonicalPath><location.search>` (replace)
- `ActivityDetails.tsx:138` → `/activities/checkout/:activityId?date=YYYY-MM-DD&time=HH:mm&pax=N[&opt=<optionId>]` with `state: {selectedDate, selectedTime, participants, selectedOptionId}`
- `ActivityDetails.tsx:257` → `/activities`; `ActivityCrossSell` (760) cards → `activityDetailPath()`

### `expCheckout`
- `ActivityBookingCheckout.tsx:312` (`zeroFee`) → `/activities/booking-success/:reservationId` with `state: {reservation, activity}`; `:841` (paid) → same with `state.reservation` overridden to `{status:'pending', paymentMethod:'online_payment', payment.status:'requires_capture'}`
- `ActivityBookingCheckout.tsx:367` → back to `activityDetailPath(activity)`

### `expDone`
- `ActivityBookingSuccess.tsx:144,256,395` → `/user/reservationsHistory`; `:414` → `/contact-us`; `:441` → `/listings/listing-grid[?city=]`; `:463` → `/activities?city=`; `:498` → `/`; `tel:+212000000000` (408, placeholder number), `mailto:contact@cardnd.com` (411); voucher PDF + `.ics` downloads; `:119,481,506` back-button trap

### `content`, `agency`
- `aboutus.tsx`, `faq.tsx`: in-page `#faqN` anchors only; `faq.tsx:19` → `/`
- `termscondition.tsx:10` → `/assets/cardnd-politiques-client-b2c.pdf`; TOC `#doc-*`/`#art-*` anchors
- `privacypolicy.tsx`: in-page anchors, external links from tokens, `mailto:`
- `bloglist.tsx:54,73,87,94` → `/blog/blog-details/:id`; `bloglist.tsx:208-262` → `/blog/blog-details` (no id → row 5)
- `contact.tsx`: `tel:`, `mailto:contact.cardnd@gmail.com`
- `agency.tsx:291` → `/listings/listing-details/:id`; `:326,454` → `/listings/listing-details` (no id → row 5); `:145` → `/authentication/register`

### External entries (not in `src/`)
- e-mails → `https://cardnd.com/user/reservationsHistory` (`reservationConfirmed.fr.js:106`), `https://cardnd.com/user/user-messages` (`reservationConfirmed.fr.js:114`, `chatNotificationService.js:467`)
- e-mails → `https://cardnd.com/user/reservations` (`activityRequestReceived.fr.js:55`, `activityVoucher.fr.js:55`): **not a route** → row 5 → `/` (§7)
- `/go/demandes`, `/go/parc` are served by the API host (`specs/modules/notifications/00-overview.md:68`), not by this app.

## 3. Query-string contract per page

All parsing uses `new URLSearchParams(location.search)`; `query-string` and `useSearchParams` are not used anywhere.

### Global
| key | reader | format | missing / invalid |
|---|---|---|---|
| `fbclid` | `analytics/metaPixel.ts:92-93` | opaque string | ignored when absent |

### `results` — `/listings/listing-grid/:categorySlug?` (`listing-grid.tsx:44-54`)
| key | format | default | behaviour |
|---|---|---|---|
| `city` | city label, e.g. `Marrakech` | none | present → `GET /api/client/available-cars` + `/api/client/bikes/available`; absent → `/api/client/cars` (or `/api/client/bikes` when `type=bikes`) |
| `startDate`, `returnDate` | `YYYY-MM-DD` | none | forwarded raw to the API in city mode; any of the four date/time keys present → `robots=noindex,follow` |
| `pickupTime`, `returnTime` | `HH:mm` | none | forwarded raw (city mode only) |
| `seats` | integer | none | `Number()`; cars, city mode only |
| `transmission` | `Manual` \| `Automatic` (as written by SearchNav) | none | forwarded raw; cars, city mode only |
| `fuelType` | comma list, e.g. `Diesel,Essence` | none | forwarded raw (cars and bikes, city mode) |
| `delivery` | string | none | forwarded raw. **SearchNav writes `freeDelivery`, not `delivery`**, so the advanced «livraison gratuite» filter never reaches the API |
| `type` | `bikes` | cars | initial tab; `bikes` without `city` and without slug → all bikes |
| `page` | integer | — | **not read**; pagination links write `?page=N` but `preventDefault` keeps the URL unchanged |
| path `:categorySlug` | slug | none | takes precedence over `city`: `GET /api/category/:slug` (cars + bikes merged) |

Precedence: `categorySlug` > `city` > `type=bikes` > all cars. `FilterModal` filters (`appliedFilters`) and sort are local state, not in the URL.
Example: `/listings/listing-grid?city=Marrakech&startDate=2026-11-02&returnDate=2026-11-05&pickupTime=10:00&returnTime=10:00&seats=5&transmission=Automatic&fuelType=Diesel`

### `home` — `/` and the `SearchNav` in `Header` (`searchNav.tsx:57-141`)
SearchNav pre-fills from the current URL on every page that renders `Header`: `city`, `startDate`/`returnDate` (`new Date("YYYY-MM-DD")` = UTC midnight, so west of UTC it shows the previous day; invalid → Invalid Date), `pickupTime`/`returnTime`, `seats` (`Number`), `transmission` (prefix `man*`/`auto*`, case-insensitive), `fuelType` (comma list mapped through `FUEL_DISPLAY_MAP`, unknown tokens dropped), `freeDelivery` (`true`/`1`/`yes`). It re-syncs on `pathname` change and the advanced keys on `search` change. Home itself reads no key.
Example: `/`

### `vehicle` — `/listings/listing-details/:id` (`listingDetails.tsx:206-327`)
| key | format | default | behaviour |
|---|---|---|---|
| `startDate` (legacy `pickup`, read first) | `YYYY-MM-DD` | none | `parseISO`; invalid → Invalid Date |
| `returnDate` (legacy `return`, read first) | `YYYY-MM-DD` | none | `parseISO` |
| `pickupTime`, `returnTime` | `HH:mm` | now + 1 h (`getDefaultTime`, 316-322), not rounded | — |
`city` and `type` are not read (vehicle type is discovered by `ListingDetailsRouter` trying `/api/client/cars/:id`, then `/api/client/bikes/:id`).
Example: `/listings/listing-details/665f1c2e9b1e8a0012345678?startDate=2026-11-02&returnDate=2026-11-05&pickupTime=10:00&returnTime=10:00`

### `checkout` — `/pages/booking-detail/:carId`
No key read; the redirect it builds is `redirectToLogin(pathname + search)`. Data comes from `ReservationContext` (`localStorage.draftReservation`).
Example: `/pages/booking-detail/665f1c2e9b1e8a0012345678`

### `confirm` — `/pages/booking-success`
No key read. Router state `reservation` (preferred) + `ReservationContext` (`booking-success.tsx:24-30, 142`).
Example: `/pages/booking-success`

### `auth`
| page | key | format | default / missing |
|---|---|---|---|
| login (`login.tsx:35-46`) | `redirect` | path + search, URL-encoded | after `state.from`; default `/index` (→ `/`) |
| login | `session` | `expired` | toast «Votre session a expiré…» |
| register (`signup.tsx:27-28`) | `redirectTo` | path | default `/index` (→ `/`) |
| reset (`resetpassword.tsx:22-34`) | `token`, `id` | opaque, client id | either missing → «Invalid password reset link.» error state |
Examples: `/authentication/login?session=expired&redirect=%2Fpages%2Fbooking-detail%2F665f1c2e9b1e8a0012345678`, `/authentication/register?redirectTo=%2Fjoin-us`, `/authentication/reset-password?token=abc123&id=665f1c2e9b1e8a0012345678`

### `exp` — `/activities/:categorySlug?` (`ActivityGrid.tsx:36-39`, `ActivitySearchNav.tsx:16-20, 224-226`)
| key | format | default | behaviour |
|---|---|---|---|
| `city` | city label | `''` | filters; drives SEO title/canonical; any of `city`/`date`/`categoryId` = "search mode" (filter button shown) |
| `date` | `YYYY-MM-DD` | `''` | `new Date(...)` in ActivitySearchNav |
| `categoryId` | Mongo id | `''` | filter; works even with the category strip hidden (`featureFlags.ts:27-28`) |
Changing any of the three resets local filters (`ActivityGrid.tsx:67-70`). Path `:categorySlug` is ignored.
Example: `/activities?city=Marrakech&date=2026-11-02`

### `expDetail`
No key read; the query is preserved through the canonical replace (`ActivityDetails.tsx:84`).
Example: `/activities/marrakech/vallee-de-lourika-et-les-sept-cascades-de-setti-fatma/sBcujJnH0pb-o2Xj`

### `expCheckout` — `/activities/checkout/:id` (`ActivityBookingCheckout.tsx:42-77`)
Router state wins over the query, key by key.
| key | format | default |
|---|---|---|
| `date` | `YYYY-MM-DD` | `todayISO()` |
| `time` | `HH:mm` | `''` |
| `pax` | integer (`Number`) | `2` (`NaN` from an invalid value is falsy → 2) |
| `opt` | option id | `null` → default option logic (129) |
Example: `/activities/checkout/665f1c2e9b1e8a0012345678?date=2026-11-02&time=09:00&pax=2&opt=665f1c2e9b1e8a0087654321`

### `expDone` — `/activities/booking-success/:id?`
No key read. Router state `{reservation, activity}`, then `sessionStorage['act-booking-<id>']`, then `GET /api/client/activity-reservations/:id`.
Example: `/activities/booking-success/665f1c2e9b1e8a0012345678`

### Pages that read no query key
`trips`, `profile`, `favs`, `messages`, `reviews`, `partner`, `content` pages, `agency`, `/contact-us`, forgot-password.

## 4. Global chrome behaviours

### 4.1 `common/header.tsx` (`Header`) — used by home-one, home-three, PageLayout, UserLayout
- Mounts `AppBanner` above the header (§4.9).
- Sets `<html lang>` to `fr`/`en` from `LanguageContext` (22-27).
- **Desktop row** (`d-none d-md-block`, ≥ 768 px): logo `assets/img/logon.svg` (47 px at ≥ 992) and compact logo `assets/img/logo-smalln.png`, both → `/`; `CategoryToggle` absolutely centred; right list (`d-none d-lg-flex`, ≥ 992 px):
  - «Devenir partenaire» (`translations.nav.becamePartner`) → `/join-us`, shown whenever `partnerStatus !== 'approved'` (default `'none'`, so guests see it);
  - «Mode Agence» (`translations.nav.dashboard`, fallback hard-coded) external link to `dashboardUrl`, `target=_blank`, when authed, approved, `dashboardUrl` set and not loading;
  - `CurrencyToggle` (§4.5);
  - language `NavDropdown` (globe icon): «English» / «Français», bold on the active one → `setSelectedLanguage`;
  - account `NavDropdown` (bars icon): guest → «Se connecter» `/authentication/login`, «S'inscrire» `/authentication/register`; authed → header line `client.clientname`, Favoris, Profil, Avis, Mes réservations, Messages (only when `conversations.length > 0`, with an unread badge `nav-unread-dot` showing `unreadTotal`, `99+` cap), divider, Déconnexion (`logout()`).
- **Partner status API:** when authed, `GET ${BASE_URL}/api/client/auth/partner/status` with `Authorization: Bearer <localStorage.jwt_token>` → `{partnerStatus, dashboardUrl}`; runs on `[isAuthenticated, client]`; logs to the console.
- **Mobile/tablet** (< 992 px): a second `CategoryToggle` strip (`d-lg-none`). Between 768 and 991 px both toggles render. Below 768 px there is no logo, no account menu, no language or currency control in the header.
- `SearchNav` below (§4.4).
- Badges: messages unread count (menu item only).

### 4.2 `common/header2.tsx` (`Header2`) — BookingDetailLayout, Header2PageLayout, ActivityDetailLayout, and inside contact, join-us, profile, trips
- Same logos and centred `CategoryToggle` (`d-none d-lg-block`: hidden below 992 px).
- Right list (≥ 992 px): `CurrencyToggle`; language dropdown **only when `!isScrolled || isAuthenticated`** (`isScrolled` = `scrollY > 50`); account menu identical to Header (same Messages rule and badge).
- No partner link (commented out, 116-142), no partner-status call, no `AppBanner`, no search bar.
- Below 992 px: logo only.

### 4.3 `common/HeaderActivities.tsx` — ActivityLayout (`/activities` grid)
- Logos, centred `CategoryToggle` (≥ 992 px), `CurrencyToggle`, language dropdown with the same scroll rule as Header2.
- Account menu: guest login/register; authed `clientname`, Favoris, «Profile» and «My Reservations» (**hard-coded English**, 149, 154), Déconnexion. No Avis, no Messages entry, no unread badge.
- `ActivitySearchNav` below (`act-snav-wrapper`): desktop city field (suggestions from the static `cities` list), date picker (min today), search button; mobile (< 992) collapsed button «Rechercher une activité» → full-screen modal (Où ?, Quand ?, Effacer, Rechercher). In search mode a filter button dispatches `cardnd:open-activity-filters` and shows `active` when `categoryId` is set.
- Imports `style/stylesheet/headerActivities.css`.

### 4.4 `common/searchNav.tsx` (UI only; logic belongs to the API/logic audits)
- Desktop (≥ 992 px): «Où ?» city input with a suggestion list from `core/data/dest_time/dest_time` `cities`, required (`cityError` focus); «Quand ?» PrimeReact range calendar (min today, Airbnb-style day cells, «Suivant» and «Effacer» buttons); pickup and return time `react-select` (options `timeOptions`, today filtered from the next 30-minute slot, menu scrolls to 12:00); «Options (optionnel)» popover: «Afficher uniquement les agences avec livraison gratuite» checkbox, Sièges chips 2/4/5/7/9, Boîte chips `Manual`/`Automatic` (English values shown as labels), Carburant chips Essence/Diesel/Hybride/Électrique, «Effacer»; summary text e.g. «5 sièges · Manual»; round search button.
- Display dates use `toLocaleDateString("en-US", {month:"short", day:"numeric"})` (e.g. «Nov 2»), not fr-MA.
- Mobile (< 992 px): a single button `translations.search.startSearch` → full-screen modal (close button `aria-label="Close search"`), sections Où / Prise en charge / Retour, clear-all and search; `body.style.overflow="hidden"` while open.
- Listens for `cardnd:open-search` (focus the first missing field, scroll into view): **no component dispatches it** (dead listener; the only reference is a commented line in `CarCards.tsx:7`).
- On `scrollY > 300` dispatches `cardnd:search-shrink` (also dispatched by `hooks/useScrollBanner.ts:14`); `header.tsx` no longer listens (commented).
- Fires `trackStd("Search", {...})` on submit.

### 4.5 `CategoryToggle.tsx` and `CurrencyToggle.tsx` (children of all three headers)
- CategoryToggle: tabs «Véhicules» (animated car SVG) → `/` and «Expériences» (balloon SVG + badge «NEW») → `/activities`. Active tab = Expériences when `ACTIVITIES_ENABLED && pathname.startsWith("/activities")`, else Véhicules. Flag OFF → Expériences is a non-clickable `div` with badge «Bientôt», `aria-disabled`. Injects its CSS through a `<style>` element.
- CurrencyToggle: pill showing `MAD`/`EUR`/`USD`; menu «Dirham marocain (MAD)», «Euro (EUR)», «Dollar américain (USD)» → `CurrencyContext.setCurrency` (persisted in `localStorage.selectedCurrency`; rates from `GET /api/currency/rates`). `≥ 992 px` only.
- Language (all headers): `LanguageContext` holds `selectedLanguage` in memory only, default `fr`, initial translations object `en` until the first effect swaps it. **Not persisted** (reload → French).

### 4.6 `common/NavDropdown.tsx`
- React-state dropdown (`<li class="dropdown navdd">` + toggle button + `<ul role="menu">`), `aria-expanded`, `aria-haspopup="menu"`, `aria-controls`.
- One open at a time via window event `cardnd:navdd-open`; closes on outside `mousedown`/`touchstart`, on `Escape` (focus returns to the button), on `pathname` change, and on a click on any `.dropdown-item`.
- Covered by `common/__tests__/navDropdown.test.tsx`.

### 4.7 `common/footer.tsx` (`Footer`) — every layout with a footer, and inside home, contact, join-us, profile, trips
- Breakpoint `window.innerWidth <= 992`, updated on resize.
- **Mobile (≤ 992 px):** 80 px spacer + fixed bottom bar with three items, labels **hard-coded English**: «Explore» (search icon) → `/`, «CARDND» (logo `assets/imgs/logo/Cardnd-Logo-Black.png`) → `/`, and «Account» → `/user/user-profile/profile` (authed) or «Register» → `/authentication/login` (guest). No badge.
- **Desktop (> 992 px):** four columns — Explorer (Rechercher des voitures → `/listings/listing-grid`, Accueil, À propos), Partenaires (→ `/join-us`), Support (Contact → `/contact-us`, CGU → `/pages/terms-condition`, Confidentialité → `/pages/privacy-policy`), Contact (`tel:+212708282195` shown «+212 708-282195»; mail link `mailto:contact@openlluna.com` whose visible text is `contact.cardnd@gmail.com`; newsletter form).
- Newsletter: `POST ${BASE_URL}/api/newsletter/add {email}`; toasts «Subscribed successfully!» / server `error` or «Something went wrong» (English).
- Bottom bar: «© {allRights} OPEN LLUNA» (external), Mastercard/Visa icons linking `#`, language display («English (US)»/«Français», read-only), currency display hard-coded «MAD» (ignores `CurrencyContext`), social links Facebook, Instagram, X (the X link's `aria-label` says Instagram).
- Mounts `<ToastContainer position="top-right" autoClose={3000}/>`: the app-wide toast host for pages that have no container of their own. `ActivityDetailLayout` has no Footer, so activity detail/checkout/success have no global toast host.
- `footer-top` uses AOS `data-aos="fade-down"`.

### 4.8 `activities/ActivityMiniFooter.tsx` — ActivityDetailLayout
- One line: «© {année} CARDND — Tous droits réservés.» · «Conditions générales» → `/pages/terms-condition`. No mobile bar, no newsletter, no toasts.

### 4.9 `common/AppBanner.tsx` — rendered only by `Header`
- Shows when the user agent matches iPhone/iPad/iPod or Android **and** `localStorage.appBannerDismissed` is absent or older than **1 hour** (the constant is named `oneDayInMs` but equals 3,600,000 ms).
- Content (hard-coded English): logo `/assets/img/logo-smalln.png`, «Get the app», «The fastest, easiest way to Cardnd», button «Use app» → store URL (§2), close button (`aria-label="Close banner"`) writes `appBannerDismissed = Date.now()`.

### 4.10 `user/ChatBubble.tsx` (frozen) — global, every route
- Rendered only when the auth check is done and `isAuthenticated && (hasActiveReservation || openAgencyConversations.length > 0)`.
- `hasActiveReservation` from `GET /api/stats/client/reservations`: any reservation `pending`, or `confirmed` and upcoming, or currently inside its dates. Socket and conversation list come from `ChatInboxContext` (`/api/conversations*` via `services/chatApi.ts`; socket events `register`, `chat:join`, `chat:new_message`, `chat:conversation_updated`, `chat:message_updated`, `chat:typing`).
- Closed state: round button (60 px, bottom 28 px / right 28 px, green border; 52 px at 16 px on ≤ 480 px), `aria-label="Ouvrir le chat"`, unread badge `unreadTotal` (cap «9+»); tooltip «Besoin d'aide avec votre réservation ?» 1.5 s after an active reservation is detected, auto-hides after 8 s; preview card of the last incoming message (title = agency name or «Support Cardnd»), auto-dismiss 10 s, click opens that thread.
- Open state: window with header (agency initials or support avatar, title, status «Assistant automatique» / «En attente d'un agent...» / «Agent en ligne» / «Support Cardnd» or the agency subtitle, presence dot for support only), close button; pill strip «Support» + one pill per open agency thread with unread dots (only when the client has an agency thread); messages pane with «Messages précédents», date separators, bot reservation cards (image `${BASE_URL}/api<carImage>`, dates, status pill, price), bot buttons, in-thread star rating; typing dots (support only); composer «Tapez votre message...» (Enter sends, Shift+Enter newline) or hints «Utilisez les options ci-dessus» (bot flow), resolved → «Comment évaluez-vous cette assistance ?» stars + «Nouvelle conversation», closed agency thread → «Cette conversation est terminée…».
- Opening lands on the thread `pickDefaultThread()` picks (unread agency thread first); support conversation is created on demand (`startConversation`).
- ≤ 480 px: the window becomes a bottom sheet (88 vh). On ≤ 992 px it overlaps the footer's fixed mobile bar area (bubble at bottom 16 px).

### 4.11 `common/MarketingConsentModal.tsx` — rendered only by `home-one.tsx` (756-762)
- When: authed, `client.marketingConsent !== true`, and `sessionStorage.marketing_modal_shown` absent; appears after 4 s.
- Content: logo, title «Ne manquez aucune promotion !», description, accept «Oui, je veux recevoir les offres» («Enregistrement...» while loading), dismiss «Peut-être plus tard», privacy line with `<a href="/pages/privacy-policy">`. Backdrop click dismisses.
- Accept: `PATCH ${BASE_URL}/api/client/auth/marketing-consent {marketingConsent:true}` with Bearer `jwt_token` (`fetch`); `onAccept` runs on success **and** failure; home then calls `refreshClientData()`. Both outcomes write `sessionStorage.marketing_modal_shown = 'true'`.

### 4.12 `common/OnlinePaymentAnnouncementModal.tsx`
- Vehicles variant on `/` (`home-one.tsx:134-145`): `localStorage.cardnd_payment_popup_count < 3`, shown after 1.5 s, count incremented when shown. Copy: tag «Nouveau — paiement en ligne», «Votre voiture, réservée. Avant même votre arrivée.», «Payez une petite partie en ligne pour réserver. Le reste ? À l'agence…» (this describes `commission_only`; it is static and does not read `onlinePaymentMode`).
- Activities variant on `/activities` (`ActivityGrid.tsx:53-65`): `localStorage.cardnd_activities_popup_count < 3`, 1.5 s. Copy: «Réservez votre expérience. Roulez à −5 %.», badge «−5% sur la voiture» (static marketing claim; no discount logic is linked to it in the storefront).
- Close: backdrop click or ✕ (`aria-label="Fermer"`). `role="dialog"`, `aria-modal`. Animated SVG stage; camel image `/assets/img/activities/camel-walking.png`.

### 4.13 `common/progressbar.tsx` (`Progress`) — every layout except the auth group
- Circular scroll-progress button (`progress-wrap`, class `active-progress` once scrolled); click → `window.scrollTo(0,0)`.
- Adds a new `window` scroll listener **on every render** and never removes it (listener leak).

### 4.14 `ScrollToTop.tsx` (frozen)
- `window.scrollTo(0,0)` on every `pathname` change; query-only changes do not scroll.

### 4.15 Other always-on behaviour
- `MetaPixelBoot` (frozen, above routes) and `useMetaPixel.ts:18` skip pixel page views for paths starting `/admin` or `/agency`.
- `Feature` toggles the `main-wrapper` class `menu-opened` from `state.mobileSidebar` (Redux), which nothing in LIVE chrome sets to true.

## 5. SEO per LIVE route

`Seo` = `src/seo/Seo.tsx` (react-helmet: title, description, canonical, optional robots, hreflang alternates, `og:*`, `twitter:*`, `html lang`). `JsonLd` = `src/seo/JsonLd.tsx` (`dangerouslySetInnerHTML`). Cold loads start from `public/index.html` defaults (title «Cardnd — Car rental in Morocco | Location de voiture au Maroc», description, canonical `https://cardnd.com/`, og tags, all marked `data-react-helmet`). On client-side navigation to a route with no head component, what remains in the head is react-helmet's unmount behaviour; not verified at runtime.

| Route | Component | title | description | canonical | robots | OG / JSON-LD |
|---|---|---|---|---|---|---|
| `/` | `Seo` + 2 `JsonLd` (`home-one.tsx:502-531`) | `translations.home.helmet.title` | `translations.home.helmet.description` | `https://cardnd.com/` | — | og image `cardnd-og.jpg`; hreflang to `/fr/`, `/ar/`, `/en/` (routes that do not exist → catch-all); JSON-LD `Organization`, `WebSite` + `SearchAction` targeting `https://cardnd.com/en/search?query={query}` (not a route) |
| `/listings/listing-grid/:categorySlug?` | `Seo` + `JsonLd` (`listing-grid.tsx:703-713`) | English: «{Category} in Morocco \| Cardnd» / «Car rental in {City} \| Cardnd» / «Car rental across Morocco \| Cardnd» | English, «Pay online or cash» | category > `?city=` > root | `noindex,follow` when any date/time key or a non-default filter | `lang="en"`; hreflang fr-MA/ar-MA/en all = canonical; JSON-LD `ItemList` (when cars) + `BreadcrumbList` |
| `/listings/listing-details/:id` | `Seo` + `JsonLd` (`listingDetails.tsx:1187-1211`) | «{Brand} {Model} {Year} in {City} \| Cardnd» | English | `https://cardnd.com/listings/listing-details/:id` | — | `lang="en"`, no og image; JSON-LD `Product` + `Offer` (MAD) |
| `/activities/:categorySlug?` | `ActivityGridSEO` (`ActivitySEO.tsx:26-71`) | French, city/category variants | French | `/activities` (+ `?city=`) | `index, follow` | og locale `fr_MA`; JSON-LD `ItemList` (20 items) |
| `/activities/:citySlug/:activitySlug/:publicId`, `/activities/details/:id` | `ActivityDetailSEO` (`ActivitySEO.tsx:79-179`); error state `ActivityPrivatePageSEO` | «{title} à {city} — {category} \| Cardnd» | French | `activityDetailPath()` | `index, follow` (error: `noindex, nofollow`) | og image = first activity image; JSON-LD `TouristAttraction` (+ `Offer` MAD, `AggregateRating`) + `BreadcrumbList` |
| `/activities/checkout/:id` | `ActivityPrivatePageSEO` | French/English per language | — | — | `noindex, nofollow` (+ googlebot) | — |
| `/activities/booking-success/:id?` | `ActivityPrivatePageSEO` | French | — | — | `noindex, nofollow` | — |
| `/contact-us` | `Helmet` direct (`contact.tsx:307-316`) | `translations.contact.pageTitle` ‖ «Contactez-nous \| Cardnd» | yes | `https://cardnd.com/contact-us` | — | none |
| `/join-us` | `Helmet` direct (`bacamepartner.tsx:267-274`) | `translations.joinUs.helmet.title` | yes | `https://cardnd.com/join-us` | — | none |
| `/pages/aboutUs` | `Helmet` direct (`aboutus.tsx:29-33`) | `translations.aboutUs.helmet.title` | yes | `https://cardnd.com/aboutUs` (**wrong path**, real path is `/pages/aboutUs`) | — | none |
| `/blog` | `Helmet` direct (`bloglist.tsx:39-43`) | «CarDND Blog - Expert Tips & Guides on Car Rentals» | English | `https://cardnd.com/blog` | — | none |

**LIVE routes with no SEO component:** `/pages/booking-detail/:carId`, `/pages/booking-success`, `/pages/terms-condition`, `/pages/privacy-policy`, `/pages/faq` (in the sitemap), `/pages/agency/:agencyName`, `/blog/blog-details/:blogId`, `/user/user-profile/profile`, `/user/reservationsHistory`, `/user/user-wishlist`, `/user/user-messages`, `/user/user-reviews`, all four `/authentication/*` pages. None of the private ones (checkout, success, account, auth) sets `noindex`; `public/robots.txt` disallows `/checkout/`, `/account/`, `/auth/`, `/admin/`, which match none of the real paths.

**Sitemap** (`src/scripts/generate-sitemap.mjs`, committed output `public/sitemap.xml`): `/`, `/contact-us`, `/pages/faq`, `/pages/aboutUs`, `/activities` (flag), `/listings/listing-grid`, 4 category slugs (`economy`, `standard`, `luxury`, `suv-44`), 6 city URLs `?city=` (Marrakech, Casablanca, Rabat, Tangier, Agadir, Fes; `/listings/city/<slug>` only when `USE_CLEAN_CITY_ROUTES=1`, a route that does not exist), car details from `/api/cars/sitemap` (none in the committed file), activity details from `/api/client/activities/sitemap` (8 in the committed file).

## 6. Route snapshot fixture

`docs/route-vive/audit/route-snapshot.json`: 74 objects `{path, layout, element, flag}` in registration order (the order of §1).

- `path` is the full pattern as matched (relative children resolved against their parent: `agency/:agencyName` → `/pages/agency/:agencyName`, `booking-checkout/:carId` → `/pages/booking-checkout/:carId`, `*` → `/*`). Optional segments keep their `?`.
- `layout` is the layout component name, or `none` for the auth group and the top-level redirects.
- `element` is the component name; redirects are written `Navigate(to="…")`, with `, replace` when the JSX passes `replace`.
- `flag` is `ACTIVITIES_ENABLED`, `!ACTIVITIES_ENABLED` (row 43, the alternative branch of the same ternary) or `null`.
- Duplicates and shadowed registrations are kept: the G2 test must pin them, since removing one changes which layout wins.

## 7. Findings for the orchestrator

### Decisions needed
- **D-R1 — API-backed orphans.** `/pages/booking-checkout/:carId`, `/pages/payment-test`, `/user/user-bookings` call real endpoints but are unreachable and superseded or test code. Classified DEAD (D10) here, against the letter of the auditor definition. Confirm DEAD.
- **D-R2 — Agency page path and layout.** PAGE-MAP and D9 say `/agency/:agencyName` under `HeaderLayout` with its own header. Reality: the route is `/pages/agency/:agencyName` under `PageLayout` (Header + Footer), the page renders no header, and `/agency/:x` redirects home. It is also an orphan (no inbound link). D9's reason for keeping it legacy-only does not apply; it could be chrome-only like `content`. Owner to choose: keep legacy-only, or chrome-only.
- **D-R3 — Error pages.** PAGE-MAP wave E lists `/pages/error-404`, `/pages/error-500`, `/pages/maintenance` under `errors`. All three are DEAD by evidence (linked only from `/Motors`; the catch-all goes to `/`). Owner to choose: keep in wave E as static RV views, or treat as DEAD (D10).

### PAGE-MAP corrections (for 0.6)
- `vehicle`: `listingDetails.tsx` does not render `ActivityCrossSell` (it is rendered by `ActivityDetails.tsx:760` and `ActivityBookingSuccess.tsx:469`).
- `home`: `ActivitiesTeaser` is not rendered anywhere.
- `results`: `listing-map` is DEAD (row 41).
- `exp`: the `:categorySlug` path param is ignored; filtering is by `?categoryId=`.
- `/join-us`, `/user/user-profile/profile`, `/user/reservationsHistory` (like `/` and `/contact-us`) render their own header and footer inside the element under `HeaderLayout`; the shell must not add a second one when the RV view is off, and must provide the RV shell itself when it is on.
- `checkout`: the `#sign_in_modal` login box (`booking-detail.tsx:2479`) is DEAD (no trigger). The live guest path is the `!isAuthenticated` branch (last name required, 501), reachable only if a guest gets past the vehicle page's `AuthGate`.

### Risks seen while auditing (not fixed; out of scope)
- Activity e-mails link to `https://cardnd.com/user/reservations` (`activityRequestReceived.fr.js:55`, `activityVoucher.fr.js:55`): not a route, lands on `/`.
- Web password reset cannot complete: no link is e-mailed (code instead), and the page sends `token` where the API reads `code`.
- `SearchNav` writes `freeDelivery`; `listing-grid` reads `delivery`: the free-delivery filter is silently dropped.
- `/pages/payment-test` is publicly routed and can call `POST /api/payments/create-intent`.
- `signup.tsx:31` logs the password to the console (`console.log("Attempting to register:", {clientname, email, password})`).
- Direct load of `/pages/booking-detail/:carId` without `localStorage.draftReservation` throws a TypeError at render (no ErrorBoundary).
- `/sitemap.xml` and `/robots.txt` routes redirect to themselves if reached client-side.
- Hard-coded English in LIVE chrome: footer mobile bar, AppBanner, HeaderActivities menu items, newsletter toasts, SearchNav date format and transmission labels.
- No language or currency control below 992 px; language choice is not persisted.
- `Progress` leaks a scroll listener per render.
- `aboutUs` canonical points to `/aboutUs`; home hreflang and JSON-LD `SearchAction` point to non-existent routes; private pages have no `noindex`.
