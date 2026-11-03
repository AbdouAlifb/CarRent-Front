# STORAGE — browser storage, pixel, flags and third parties (Phase 0 audit)

Package: P0-STORAGE · Branch `redesign/route-vive` @ `ff332dd` · Audited 2026-10-23 · Read-only.
Scope: `src/**` excluding `__tests__/` and `*.test.*` (those only stub storage; see §1.4).
Line numbers are against `ff332dd`. All example values below are **fake**.

This file supersedes the seed table in `01-rules/STORAGE-CONTRACT.md`. Corrections to the seed are listed in §1.3.

---

## 1. Keys

### 1.1 localStorage

| # | Key (exact pattern) | Writers (file:line) | Readers (file:line) | Value format and serialization (fake example) | Cleared when | If lost |
|---|---|---|---|---|---|---|
| L1 | `jwt_token` | `core/services/authService.ts:96` (`setSession(token)`, called by `login` :53, `register` :33, `AuthContext.tsx:82` boot re-set, `AuthContext.tsx:118` Google) | `core/utils/jwt.ts:2` (`getStoredToken`, used by `AuthContext.tsx:72`, `axiosInstance.ts:40`, `booking-detail.tsx:726`, `bacamepartner.tsx`), `axiosInstance.ts:18` (request interceptor), `AuthContext.tsx:165`, `common/header.tsx:62`, `common/MarketingConsentModal.tsx:23`, `user/hooks/useClientChat.ts:31`, `user/contexts/ChatInboxContext.tsx:178`, `user/user-profile/EditProfileModal.tsx:149,264`, `user/CancelReservationModal.tsx:96`, `booking/booking-detail.tsx:310,1279` | Raw string, **not** JSON. `eyJhbGciOi...<fake>...` | `authService.ts:99` (`setSession(null)` inside `logout()`), every logout path in §2 | User is logged out. Every authed call loses `Authorization`. Socket.IO connects with `auth.token=null`. |
| L2 | `auth_client` | `authService.ts:108` (`setUser`, via `localStorageService.setItem` → `JSON.stringify`), reached from `login` :54, `register` :34, `storeUser` :104 (Google `AuthContext.tsx:119`, `updateClient` :146, `refreshClientData` :174) | `authService.ts:112` (`getUser`, `JSON.parse`, returns `null` on error), read once at boot `AuthContext.tsx:71` | JSON object. Login/register shape `{"clientId":"c0ffee","clientname":"Test User","email":"test@example.test",...}`. After `updateClient`/`refreshClientData` it is the **merge** of previous + incoming with both `clientId` and `_id` forced equal (`mergeClient`, `AuthContext.tsx:133`). No date revive (`createdAt`, `dateOfBirth` stay strings). | `authService.ts:118` (`removeUser` inside `logout()`) | Boot sees token without client → `AuthContext.tsx:86-89` logs the user out (no redirect). |
| L3 | `client` | **No writer in `src/`** (legacy key from older builds) | none | n/a (legacy JSON client) | Only removed by `authService.ts:105` inside `storeUser()` — i.e. on Google login, `updateClient`, `refreshClientData`. **Not removed by `logout()`.** | Nothing reads it. Dead key; may linger in old browsers with stale PII. |
| L4 | `user` | **No writer in `src/`** | `user/hooks/useClientChat.ts:40` (on socket `connect`: `JSON.parse` → `socket.emit('register', client.clientId)`) | Expected JSON `{ "clientId": "..." }` | Never | Already always missing for current sessions, so `register` is never emitted from `useClientChat` (latent defect, pre-existing; chat still works through `auth.token`). RV must not "fix" it silently (behaviour change). |
| L5 | `selectedCurrency` | `core/context/CurrencyContext.tsx:95` (`setCurrency`, value passed through `coerceCurrency`) | `CurrencyContext.tsx:65` (lazy initial state, `coerceCurrency`) | Raw string `MAD` \| `EUR` \| `USD`. Anything else coerces to `MAD`. | Never (survives logout) | Display currency falls back to `MAD`. Charge currency follows (`effectiveCurrency`). |
| L6 | `draftReservation` | `booking/ReservationContext.tsx:94` (`saveToStorage`, in an effect on **every** `reservationData` change, :173-175) | `ReservationContext.tsx:78` (`loadFromStorage`, lazy initial state :169) | `JSON.stringify({...data, startDate: data.startDate?.toISOString() ?? null, returnDate: ...})`. Revive: `new Date(parsed.startDate)` / `new Date(parsed.returnDate)` when truthy; nothing else revived. Fake: `{"car":{"_id":"car1",...},"bike":null,"vehicleType":"car","rentalType":"pickup","startDate":"2026-11-02T11:00:00.000Z","returnDate":"2026-11-05T11:00:00.000Z","pickupTime":"12:00","returnTime":"12:00","totalPrice":900,"firstName":"Test","email":"test@example.test","phoneNumber":"+212600000000","drivingLicenceNumber":"X000","idPassportNumber":"X000","paymentMethod":"card",...,"discountMeta":{"pct":10,"fromDays":7,"basePricePerDay":300}}` | `clearStorage` :108 inside `resetReservationData` (:177), called only from `booking-checkout.tsx:58` when the vehicle id changes. **The effect immediately rewrites the key with the default object**, so in practice the key is never absent after first mount. **Not cleared on logout.** | Checkout loses vehicle, dates, totals and the typed personal data; `booking-success.tsx` loses the form data it re-reads after a reload. |
| L7 | `cardnd_payment_popup_count` | `home/home-one/home-one.tsx:142` (inside a 1.5 s timer, before showing the modal) | `home-one.tsx:137` | Integer as string, `"0"`..`"3"`; `parseInt(... \|\| '0', 10)` | Never | Online-payment announcement re-shows (up to 3 more page loads). |
| L8 | `cardnd_activities_popup_count` | `activities/ActivityGrid.tsx:61` (1.5 s timer) | `ActivityGrid.tsx:56` | Same as L7 | Never | Activities announcement re-shows (up to 3). |
| L9 | `appBannerDismissed` | `common/AppBanner.tsx:36` (`handleDismiss`) | `AppBanner.tsx:22` | Epoch ms as string, `"1761210000000"` | Never | Mobile app banner re-shows. Note: the TTL is **1 hour** (`1 * 60 * 60 * 1000`, :24) although the variable is named `oneDayInMs`; parity means keep 1 h. |
| L10 | `activity-eligibility:${key}` where `key = JSON.stringify([activityId, option?._id, !!option?.eligibilityPolicy?.enabled, date, participantCount])` | `activities/ActivityEligibilityRequest.tsx:28` (`update`, after POST or refresh) | `ActivityEligibilityRequest.tsx:14` (effect on `[key, authenticated]`; if present + authenticated + policy enabled → `GET /api/client/activity-eligibility/:id`) | Raw string = eligibility request `_id` (**not** JSON of the request). Fake full key: `activity-eligibility:["act1","opt1",true,"2026-11-02",{"adults":2,"children":1,"infants":0}]` → value `"elig1"` | `:22` on GET failure, `:32` when the box is unchecked, `:32` on "new request". All accesses in try/catch. Not cleared on logout. | Pending free-entry request is not resumed after reload (AC-04). The key embeds the exact `participantCount` object order — RV must pass the same object shape or the key changes. |

### 1.2 sessionStorage

| # | Key | Writers | Readers | Value | Cleared | If lost |
|---|---|---|---|---|---|---|
| S1 | `marketing_modal_shown` | `home/home-one/home-one.tsx:484` (accept), `:494` (dismiss) | `home-one.tsx:118` (effect: authenticated, not seen, `client.marketingConsent !== true` → show after 4 s) | `"true"` | Tab close only | Consent modal re-shows once more this session. |
| S2 | `cardnd:lsHint:${id}` (`id` = route vehicle id) | `listings/listingDetails.tsx:513` | `listingDetails.tsx:501` (no date params + agency long-stay deal) | `"1"` | Tab close | Long-stay popup re-shows for that vehicle. |
| S3 | `rating_modal_shown_${clientId}` | `hooks/useCompletedReservationCheck.ts:61` (only when an unrated completed reservation is found) | `useCompletedReservationCheck.ts:25` (used by `home-one.tsx:155`) | `"true"` | Tab close; **not** on logout (key is per client, so harmless) | Rating prompt re-shows. |
| S4 | `act-booking-${id}` (`id` = activity reservation id from route) | `activities/ActivityBookingSuccess.tsx:97` (effect whenever `reservation`/`activity` change) | `ActivityBookingSuccess.tsx:84` (render-time, initial state fallback after `location.state`) | `JSON.stringify({ reservation, activity })` — full server objects, no date revive | Tab close | Page refetches the reservation (spinner). Note: `JSON.parse` at :85 is **not** in try/catch — a corrupted value crashes the page (pre-existing). |

### 1.3 Cookies

| # | Name | Writer | Reader | Value | Attributes | Cleared |
|---|---|---|---|---|---|---|
| C1 | `_fbc` | `analytics/metaPixel.ts:95` (`ensureFbpAndFbcFromLanding`, only if URL has `fbclid`; overwrites any existing value) | `metaPixel.ts:85` `readCookie`, used at `booking-detail.tsx:1278` | `fb.1.<Date.now()>.<fbclid>` e.g. `fb.1.1761210000000.FAKEclid` | `Path=/; Max-Age=63072000` (2 y), no `Secure`/`SameSite`, first-party | Never by the app |
| C2 | `_fbp` | `metaPixel.ts:101` (only if no `_fbp=` already in `document.cookie`) | `readCookie` at `booking-detail.tsx:1277` | `fb.1.<Date.now()>.<randomUUID without dashes \| Math.random base36>` | same | Never |

Both are written **only when the pixel is enabled** (`META_PIXEL_ID` set **and** `location.hostname` ∈ {`cardnd.com`, `www.cardnd.com`}, `metaPixel.ts:10-18`). On any other host (localhost, DO preview URL) no cookie, no fbq. `fbevents.js` itself may also set `_fbp`; the app's own writer runs once on mount (`useMetaPixel.ts:10-13`).

### 1.4 Seed corrections and explained occurrences

- `user` (seed: written by `AuthContext`/`localStorageService`) — **no writer exists**; only `useClientChat.ts:40` reads it (L4).
- `client` (seed: written by `authService`) — **never written**, only removed in `storeUser` (L3).
- `cardnd_payment_popup_count` lives in `home-one.tsx`, not `OnlinePaymentAnnouncementModal.tsx`.
- `marketing_modal_shown` lives in `home-one.tsx`; `MarketingConsentModal.tsx:23` only reads `jwt_token` (and calls **`PATCH`** `/api/client/auth/marketing-consent`, not POST as MK-01 says).
- `activity-eligibility:*` stores the request id string, not the JSON request.
- `localStorageService.ts:7,15,28,36` — the generic JSON wrapper (try/catch, `console.error` on failure). Only `auth_client` uses it. `clear()` is never called.
- `EditProfileModal.tsx:115`, `AuthContext.tsx:153`, `ReservationContext.tsx:71` — comments only.
- `__tests__` stubs: `activityEligibilityRequest.test.tsx`, `unauthorizedInterceptor.test.ts`, `clientSessionMerge.test.tsx`, `EditProfileModal.test.tsx`, `authSessionBoot.test.tsx` — test fixtures, not product keys.
- New key `rv_ui_override` (localStorage, `rv \| legacy`) is **not yet in `src/`** (`src/rv/` does not exist on `ff332dd`); it lives in the handoff template (§4.2).

All 62 `rg -n "localStorage|sessionStorage|document\.cookie" src` hits (non-test) are covered by §1.1–1.4.

### 1.5 Unguarded access (a crash, not just a lost value, when storage throws)

Safari private / disabled storage throws on access. Unguarded today: `CurrencyContext.tsx:65,95` (provider sits at the app root → whole app), `jwt.ts:2`, `axiosInstance.ts:18`, `authService.ts:96,99,105`, `ReservationContext.tsx:108`, `home-one.tsx:118,137,142,484,494`, `ActivityGrid.tsx:56,61`, `AppBanner.tsx:22,36`, `listingDetails.tsx:501,513`, `useCompletedReservationCheck.ts:25,61`, `ActivityBookingSuccess.tsx:84,97`. Guarded: `localStorageService`, `ReservationContext` load/save, `ActivityEligibilityRequest`. Parity rule: RV does not change this; noted as risk.

---

## 2. Logout matrix

What each logout path removes. Every path that clears anything goes through `AuthService.logout()` (`authService.ts:89-92`) = remove `jwt_token` + `auth_client` + delete `axiosInstance.defaults.headers.common.Authorization`. Nothing else is touched by any path.

| Key | Menu logout (`header.tsx:49`, `header2.tsx:41`, `HeaderActivities.tsx:27` → `AuthContext.logout` :182) | 401 interceptor (`axiosInstance.ts:31-43`) | Token expired at boot (`AuthContext.tsx:79-90`) | Token expired at checkout submit (`booking-detail.tsx:726-733`) | Token expired on partner form (`bacamepartner.tsx:175`) |
|---|---|---|---|---|---|
| `jwt_token` | cleared | cleared | cleared | cleared | **kept** |
| `auth_client` | cleared | cleared | cleared | cleared | **kept** |
| `client` | kept | kept | kept | kept | kept |
| `user` | kept (never exists) | kept | kept | kept | kept |
| `selectedCurrency` | kept | kept | kept | kept | kept |
| `draftReservation` (contains name, e-mail, phone, licence and passport numbers) | **kept** | kept | kept | kept | kept |
| `cardnd_*_popup_count`, `appBannerDismissed` | kept | kept | kept | kept | kept |
| `activity-eligibility:*` | kept | kept | kept | kept | kept |
| all sessionStorage keys | kept | kept | kept | kept | kept |
| `_fbc`, `_fbp` | kept | kept | kept | kept | kept |
| React state | `client=null`, `isAuthenticated=false` | not updated; hard navigation reloads app | not set (stays guest) | not updated; hard navigation | n/a |
| Lands on | **same page**, no navigation | `/authentication/login?session=expired&redirect=<path+search>` via `window.location.href` (no-op if already on an auth page; no redirect param if `from` is an auth page) | same page as guest | same login URL with `redirect` = checkout path+search; also sets `apiError` | `navigate('/authentication/login', { state: { from } })` (SPA, no `?session=expired`) |
| Trigger condition | click | status 401 **and** `getStoredToken()` **and** `!isAuthEndpoint(url)` (`/auth/login`, `/auth/register`, `/auth/google`, `/forgot-password`, `/reset-password`) | `!(storedClient && token && !isTokenExpired(token))` and `(token \|\| storedClient)` | `getStoredToken() && isTokenExpired()` at submit | `!token \|\| isTokenExpired(token)` |

Important: the 401 interceptor only exists on `axiosInstance`. Many call sites use raw `axios` with a hand-built `Bearer` header (`header.tsx:62`, `booking-detail.tsx:1280`, `CancelReservationModal.tsx:96`, `EditProfileModal.tsx`, `MarketingConsentModal` via `fetch`, `AuthContext.refreshClientData`, `bacamepartner.tsx:194`): a 401 there does **not** log out. AU-07 parity = keep exactly this split.

---

## 3. Meta Pixel events

Base: `loadMetaPixel()` injects `https://connect.facebook.net/en_US/fbevents.js` and calls `fbq('init', META_PIXEL_ID)` once (`metaPixel.ts:27-54`), from `useMetaPixel` mount effect, mounted by `<MetaPixelBoot/>` inside `<BrowserRouter>` (`index.tsx:46`). Every `track*` is a no-op unless the pixel is enabled (host allowlist + id) **and** `window.fbq` exists.

| Event | Call site | `fbq` call | Parameters (exact expressions) | Fires when | Event ID / CAPI |
|---|---|---|---|---|---|
| `PageView` | `analytics/useMetaPixel.ts:19` | `fbq('track','PageView')` | none | Effect on `[loc.pathname, loc.search]` — first mount and every path **or query** change; skipped when pathname starts with `/admin` or `/agency` | none |
| `Search` | `common/searchNav.tsx:336` (`handleSubmit` :316) | `trackStd` | `search_string: city`, `content_category: "car"`, `start_date: date1 ? formatDateForAPI(date1) : undefined` (`yyyy-MM-dd`), `return_date: date2 ? ... : undefined`, `pickup_time: pickupTime \|\| "12:00"`, `return_time: returnTime \|\| "12:00"` | Vehicle search submit, after city validation passes, before `navigate('/listings/listing-grid?…')`; wrapped in try/catch | none |
| `ViewContent` | `listings/listingDetails.tsx:1083` | `trackStd` | `content_ids: [car._id]`, `content_type: "product"`, `content_name: car.name \|\| \`${getBrandName(car.brand)} ${getSubBrandName(car.subBrand)}\`.trim()`, `value: Number(car.pricePerDay \|\| 0)`, `currency: "MAD"` | Effect on `[car]` — every time the `car` object identity changes (incl. refetch) | none |
| `InitiateCheckout` | `booking/booking-detail.tsx:685` (`handleConfirmAndPay` :670) | `trackStd` | `value: total` where `total = perDay * days + delivery`, `perDay = Number(reservationData.car?.pricePerDay) \|\| 0`, `days = computeRentalDays(startDate, returnDate, pickupTime, returnTime)`, `delivery = rentalType==="delivery" ? Number(deliveryFee\|\|0) : 0`; `currency: "MAD"`, `num_items: 1`, `contents: [{ id: reservationData.car?._id, quantity: days, item_price: perDay }]` | **First statement** of every "confirm and pay" click — before the `isSubmitting` guard and before validation, so it fires on failed/duplicate clicks too | none |
| `Purchase` | `booking/booking-detail.tsx:1290` (inside `createReservation` :1209, called at :739 cash and :790 online) | `trackStd(..., purchaseEventId)` → `fbq('track','Purchase',params,{eventID})` | `value: Number(finalPrice) * 0.10` (`finalPrice = data.totalPrice \|\| 0`), `currency: "MAD"`, `contents: [{ id: data.car._id, quantity: days, item_price: perDay }]` (`perDay` from bike or car `pricePerDay`), `num_items: 1` | Right after `POST /api/reservations` resolves — i.e. at reservation **creation**, before Stripe payment / agency acceptance, for both cash and online paths | `purchaseEventId = crypto.randomUUID() \|\| Math.random().toString(36).slice(2)`; sent to the API as headers `X-Meta-Event-Id`, `X-Meta-FBP` (`_fbp` cookie or `""`), `X-Meta-FBC` (`_fbc` or `""`) on the same POST → server CAPI dedups on the same id |
| `Lead` (via `trackAgencyLead`) | `pages/bacamepartner.tsx:216` (`handleSubmit` :150) | `trackStd('Lead', {...}, eventId)` | `lead_type: 'agency'`, `source: 'become_partner_modal'`, `city: formData.city`, `agency_name: formData.agencyName`, `manager_name: formData.managerName` | After `POST /api/agencyRequests` succeeds and the success modal opens | `eventId = crypto.randomUUID() \|\| String(Date.now())` passed as `eventID` to fbq only; **not** sent to the API (POST at :194 has no `X-Meta-*` headers) → no server-side dedup |
| `trackCustom` | — | — | — | **No call site** | — |

No pixel event exists for activities/experiences. `home-one.tsx:174-179` logs the build and runtime pixel id to the console on mount (reads `window._env_`, note the trailing underscore, vs `window._env` in `metaPixel.ts:4`; neither is populated by `public/index.html`, so the runtime fallback is dead).

`_fbc`/`_fbp` creation: §1.3. Called once on `useMetaPixel` mount, after `loadMetaPixel()`.

---

## 4. Flags and environment

### 4.1 `process.env.*` reads

| Variable | Read at | Default when unset | Effect |
|---|---|---|---|
| `REACT_APP_BASE_URL` | `src/config.js:1` | `https://api.cardnd.com` | API + Socket.IO origin for the whole app (`BASE_URL`) |
| `REACT_APP_GOOGLE_CLIENT_ID` | `src/index.tsx:35` | a **hardcoded** Google OAuth client id (public identifier, `*.apps.googleusercontent.com`) | `GoogleOAuthProvider clientId` |
| `REACT_APP_META_PIXEL_ID` | `analytics/metaPixel.ts:1` (+ runtime fallback `window._env.REACT_APP_META_PIXEL_ID`, :4), debug log `home-one.tsx:175` | none → pixel disabled | Pixel id; pixel also requires production hostname |
| `REACT_APP_ACTIVITIES_ENABLED` | `core/featureFlags.ts:19` | ON (only literal `"false"` disables) | Activities routes, header tab, cross-sell, wishlist tab |
| `REACT_APP_ACTIVITY_CATEGORIES` | `core/featureFlags.ts:31` | OFF (only literal `"true"` enables) | Category strip + filter chips on `/activities` |
| `NODE_ENV` | vendored `src/style/icons/fontawesome/js/*` only | CRA-provided | none for the app |

`src/environment.tsx` reads no env: exports `base_path='/'` (used by `BrowserRouter basename`, `index.tsx:45`) and `img_path='/'` (`ImageWithBasePath.tsx`); its own `BASE_URL='http://localhost:5001'` is not exported as default-used API base (dead).

`src/scripts/generate-sitemap.mjs` (postbuild, plain Node — **does not load `.env*` files**, reads only the real process env):

| Variable | Line | Default | Effect |
|---|---|---|---|
| `SITE_URL` | :6 | `https://cardnd.com` | URL prefix of every sitemap entry |
| `USE_CLEAN_CITY_ROUTES` | :7 | off (only `"1"` enables) | City URL style |
| `SITEMAP_API_BASE` | :11 | → `REACT_APP_BASE_URL` → `https://api.cardnd.com` | API base for the two endpoints |
| `REACT_APP_BASE_URL` | :12 | see above | fallback API base |
| `CARS_SITEMAP_ENDPOINT` | :20 | `${API_BASE}/api/cars/sitemap` | car detail URLs |
| `ACTIVITIES_SITEMAP_ENDPOINT` | :22 | `${API_BASE}/api/client/activities/sitemap` | activity detail URLs |
| `REACT_APP_ACTIVITIES_ENABLED` | :26 | ON | drops `/activities` URLs when `"false"` |

Committed env files (key names only, via `cut -d= -f1`): `.env` and `.env.production` are **both git-tracked** and contain `REACT_APP_GOOGLE_CLIENT_ID`, `REACT_APP_META_PIXEL_ID`, `REACT_APP_BASE_URL`, `REACT_APP_ACTIVITIES_ENABLED`. CRA loads `.env.production` during `npm run build`; App Platform build variables override it.

### 4.2 New RV flags (`$HANDOFF_DIR/05-templates/src/rv/flags/uiFlag.ts`)

| Variable | Default | Effect |
|---|---|---|
| `REACT_APP_UI` | `legacy` (anything but `"rv"`) | Build-wide UI mode |
| `REACT_APP_UI_PAGES_OFF` | empty | Comma list of RV page ids forced to legacy |
| `REACT_APP_UI_PREVIEW` | `true` (anything but `"false"`) | Allows `?ui=rv\|legacy\|reset` → localStorage `rv_ui_override`; the param is stripped from the URL at import time |

Precedence: page not enabled in registry → legacy; `PAGES_OFF` → legacy; override (if preview allowed) → override; else build mode. Every storage access try/catch'd.

### 4.3 DigitalOcean App Platform build-variable checklist (names only)

Storefront app (builds `production`, deploy-on-push disabled):

- [ ] `REACT_APP_BASE_URL`
- [ ] `REACT_APP_GOOGLE_CLIENT_ID`
- [ ] `REACT_APP_META_PIXEL_ID`
- [ ] `REACT_APP_ACTIVITIES_ENABLED` (optional — default ON)
- [ ] `REACT_APP_ACTIVITY_CATEGORIES` (optional — default OFF)
- [ ] `REACT_APP_UI` (new — omit or `legacy` until the flip)
- [ ] `REACT_APP_UI_PAGES_OFF` (new — optional)
- [ ] `REACT_APP_UI_PREVIEW` (new — default `true`)
- [ ] Postbuild sitemap (optional, have defaults): `SITE_URL`, `USE_CLEAN_CITY_ROUTES`, `SITEMAP_API_BASE`, `CARS_SITEMAP_ENDPOINT`, `ACTIVITIES_SITEMAP_ENDPOINT`

Legacy container path (`Dockerfile`, `frontend-image.yml`): only `REACT_APP_BASE_URL`, `REACT_APP_GOOGLE_CLIENT_ID`, `REACT_APP_META_PIXEL_ID` are `ARG`s; the workflow passes only `REACT_APP_META_PIXEL_ID`. Not the production path today.

---

## 5. Third parties and external origins

| Integration | Where | Config source | Details |
|---|---|---|---|
| **Stripe** | `booking/PaymentModal.tsx:2,38` (module-level memo `getStripe(pk)` = `_stripePromise \|\|= loadStripe(pk)`), used by `booking-detail.tsx` (vehicles) and `activities/ActivityBookingCheckout.tsx` (experiences). Also `booking/payment-test.tsx:104` (dev test page, un-memoised `loadStripe`). | Publishable key fetched at runtime: `GET /api/payments/config` via `axiosInstance` → `{ configured, publishableKey }` (:157-166). No env var. | `<Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "stripe" } }}>` (:174-180, :286). Fetch only when `open && clientSecret`. Errors: "Le paiement en ligne n'est pas disponible pour le moment." / "Impossible de charger le module de paiement." The memo means the first key wins for the page lifetime. |
| **Google OAuth** | Provider `index.tsx:33-39` (`@react-oauth/google` `GoogleOAuthProvider`). Buttons: `<GoogleLogin>` in `authentication/login.tsx:127`, `authentication/signup.tsx:130`, `listings/AuthGate.tsx:416`. | `REACT_APP_GOOGLE_CLIENT_ID` or hardcoded fallback | `onSuccess` → `loginWithGoogle(credential)` (`AuthContext.tsx:106`): raw `axios.post(\`${BASE_URL}/api/client/auth/google\`, { credential }, { withCredentials: true })` → `setSession(token)` + `storeUser(client)` (writes `auth_client`, removes `client`) → state set. |
| **Leaflet** | `core/maps/MapMini.tsx` (react-leaflet), used once at `listingDetails.tsx:2975` with `base="voyager"`, `variant="circle"`, `interactive` | hardcoded | voyager: `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png`; light: `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png`; attribution `© OSM (openstreetmap.org/copyright) © CARTO (carto.com/attributions)`; fallback `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, attribution `© OpenStreetMap contributors`. `attributionControl={true}`. |
| **Socket.IO** | `user/hooks/useClientChat.ts:32`, `user/contexts/ChatInboxContext.tsx:179` (`useAgencyThread.ts` imports the type only) | `io(BASE_URL, { auth: { token: localStorage jwt_token }, transports: ['websocket','polling'] })` | Same origin as the REST API. |
| **Meta Pixel** | `analytics/metaPixel.ts:51` | `REACT_APP_META_PIXEL_ID` | `connect.facebook.net` script; beacons to `www.facebook.com/tr` |
| **Google Fonts** | `style/scss/base/typography.scss:5` `@import url('https://fonts.googleapis.com/css2?family=Inter…')` | — | `fonts.googleapis.com`, `fonts.gstatic.com` |

Other hard-coded origins in `src/` (non-test, excluding vendored icon fonts): `api.cardnd.com` (config default), `cardnd.com` (SEO/canonical/JSON-LD, sitemap), `placehold.co` (image fallbacks, `reservationsHistory.tsx:420,738`), `wa.me` (links, `booking-success.tsx:497`, `profile.tsx:20`), `apps.apple.com`, `play.google.com` (`AppBanner.tsx`), `openlluna.com` (footer credit links), `stripe.com/privacy` (translation links), `www.youtube.com/embed` (`home-two/header-two.tsx:354`, template page), social links (`x.com`, `instagram`, `linkedin`, `web.facebook.com`), `schema.org`/`w3.org` (namespaces). Dead config comments: `localhost:5001`, `161.35.5.240`, an Azure staging host (`config.js:4`, `environment.tsx`).

### 5.1 CSP allowlist draft (for D14)

```
default-src 'self';
script-src  'self' https://js.stripe.com https://connect.facebook.net https://accounts.google.com/gsi/client;
connect-src 'self' https://api.cardnd.com wss://api.cardnd.com https://api.stripe.com https://www.facebook.com https://connect.facebook.net https://accounts.google.com/gsi/;
frame-src   https://js.stripe.com https://hooks.stripe.com https://accounts.google.com/gsi/;
img-src     'self' data: blob: https://api.cardnd.com https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org https://placehold.co https://www.facebook.com;
style-src   'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style;
font-src    'self' data: https://fonts.gstatic.com;
```

Notes: `'unsafe-inline'` styles are required today (inline `<style>` blocks, e.g. `header.tsx`, and Stripe/Leaflet). Stripe and Google GSI origins are what their SDKs load at runtime (not literal strings in `src/`); verify in a browser before enforcing. Vehicle/activity images are served from `BASE_URL` uploads; confirm no other image host in API data before enforcing `img-src`.

---

## 6. Language and currency persistence

**Language** (`core/context/LanguageContext.tsx`): `selectedLanguage` initial state `'fr'` (:17), **not persisted** (no storage, no URL, no `navigator.language`). Every reload returns to French. `translations` initial state is **`en`** (:18) and the effect (:20-27) switches to `fr` after the first render → one English render on boot (pre-existing flash). Switching: `setSelectedLanguage('en'|'fr')` in `header.tsx:213,222`, `header2.tsx:158,170`, `HeaderActivities.tsx:100,109`. `public/index.html` has `lang="en"`; `seo/Seo.tsx:20` sets it through Helmet.

**Currency** (`core/context/CurrencyContext.tsx`): selection from `localStorage selectedCurrency` (L5), coerced to `MAD|EUR|USD`, default `MAD`. Rates: one `GET ${BASE_URL}/api/currency/rates` on provider mount (raw `axios`), `{ EUR: res.data?.rates?.EUR ?? null, USD: ... }`; **in-memory only, no cache, no refresh** for the page lifetime. `ratesLoading` true until settled. `resolveEffectiveCurrency`: MAD → MAD; while loading → keep selection; invalid/missing rate after load → MAD (stored preference unchanged). `fmtPrice(mad)` formats with the effective currency's rate. The checkout sends `currency: effectiveCurrency` only on the online path (`booking-detail.tsx`), amounts stay MAD (CUR-01).

---

## Risks / pre-existing defects observed (parity: do NOT fix inside RV)

1. `draftReservation` holds personal and ID-document numbers and survives every logout (shared-device leak).
2. `client` legacy key never cleared by logout; `user` key read but never written (chat `register` emit dead).
3. Purchase pixel fires at reservation creation (before payment/acceptance), value = 10 % of total in MAD regardless of charge currency; InitiateCheckout fires on failed clicks.
4. Lead event id is not forwarded to the server → no CAPI dedup for agency leads.
5. Unguarded storage access in root providers (`CurrencyContext`) can white-screen in storage-blocked browsers.
6. `.env` and `.env.production` are committed to git (names only checked).
7. 401 auto-logout covers only `axiosInstance`; raw-axios calls never log out.
