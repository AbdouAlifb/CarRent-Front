# API audit — storefront ⇄ backend contract (P0-API)

Audited 2026-10-23 on `redesign/route-vive` (= `origin/production`), read-only. Backend cross-checked read-only in `CarRent-back/` (`app.js`, `routes/*.js`, `controllers/*.js`, `middleware/*.js`). No live API was called. This file is the authoritative contract for API-R1…R7; it supersedes the seed table in `01-rules/API-CONTRACT.md` §2 and the "APIs (direct)" column of `00-context/PAGE-MAP.md`.

**Legend**

| Term | Meaning |
|---|---|
| client `axiosInstance` | `src/core/services/axiosInstance.ts`: baseURL `BASE_URL`, default `Content-Type: application/json`, request interceptor adds `Authorization: Bearer <localStorage.jwt_token>` when present, **response interceptor on 401: if a token is stored and the URL is not an auth endpoint → `AuthService.logout()` + `redirectToLogin()`** (`/authentication/login?session=expired&redirect=<path>`). |
| client `axios` | bare `axios` + `${BASE_URL}`; no interceptor, no logout on 401. `AuthService.setSession` only sets `axiosInstance.defaults`, never global axios defaults. |
| client `fetch` | `window.fetch`; non-2xx does not throw. |
| auth `none` | no `Authorization` header is ever sent. |
| auth `opt·icp` | interceptor attaches the token if one is stored (axiosInstance). |
| auth `opt·hand` | `Authorization` attached by hand **only if** a token is stored. |
| auth `req·icp` / `req·hand` | the caller only runs when authenticated; header from interceptor / attached by hand (`Bearer ${localStorage.jwt_token}`). `icp+hand` = both (same value). |
| frozen | caller file is in GUARDRAILS §1.1 (byte-identical): the RV hook must call it, not copy it. |
| `{BASE}` | `process.env.REACT_APP_BASE_URL` (tracked `.env*` keys: `REACT_APP_BASE_URL`, `REACT_APP_GOOGLE_CLIENT_ID`, `REACT_APP_META_PIXEL_ID`, `REACT_APP_ACTIVITIES_ENABLED`), default `https://api.cardnd.com`. |

Line numbers are `file:line` in the worktree at audit time.

---

## §0 Summary

- About 110 live call sites inventoried (§1: ids AUTH, VEH, AGY, RAT, WL, RES, PAY, CPN/CFG/FX/STA, ACT, CHT, CNT), plus DEAD/unrouted sites (§1.12), 5 image-URL builders (§1.14) and 2 build-time calls (§1.15). Counts are approximate: a row marked "POST / DELETE" covers one toggle function.
- Every row states its client (axiosInstance / axios / fetch) and auth mode; sockets are in §3.
- Every one of the 91 seed strings is reconciled in §1.16 (inventoried, or "not called at runtime" with the reason).
- **Production defects found in the existing contract (not to be fixed in this initiative — API-R1 freezes them; listed so goldens are not mistaken for regressions):**

| ID | Finding | Effect today | Where |
|---|---|---|---|
| F-01 | Web reset page posts `{clientId, token, password}`; backend reads `{clientId, code, password}` | **Every web password reset answers 404** ("Invalid or expired…"). Forgot-password e-mails a *code*, the web page expects a `?token=&id=` link. | `authService.ts:77` ↔ `clientauthController.js:1066` |
| F-02 | `POST /api/reservations/quote` is behind `authMiddlewareNeutral` (token **required**) | Guest checkout under `commission_only`: quote 401 → `quote` stays null → pay button stuck on «calcul…». (`full` mode never calls quote.) | `reservationRoutes.js:66` |
| F-03 | `GET /api/agencies/name/:name` requires a **staff** token (`verifyToken, allStaff`); `agency.tsx` fetches it without any header | The public agency page (`/agency/:agencyName`) always ends in its error state (401 → `Agency fetch error: 401`); the cars call is never reached. | `agencyRoutes.js:17` ↔ `agency.tsx:92` |
| F-04 | `getPublicAgency` projects `longStayDiscount` (singular); the Agency field is `longStayDiscounts` | Web long-stay hint (`cardnd:lsHint:*`) and the long-stay discount in the vehicle pre-fill **never trigger**. `GET /api/config/platform` does return `longStayDiscounts`, but the web never reads it. | `agencyController.js:288` ↔ `models/agency.js:90` ↔ `listingDetails.tsx:470` |
| F-05 | Blog routes are unmounted (`app.js:701` commented out) | `/api/blogs` and `/api/blogs/:id` return Express's default 404 (HTML); `/blog*` pages render empty lists / nothing. | `bloglist.tsx:22`, `blogdetails.tsx:14` |
| F-06 | `listing-grid` sends `delivery` (from `?delivery=`) to `available-cars`; backend reads `freeDelivery` | Filter silently ignored. Also: `GET /api/client/cars` ignores `vehicleTypes`; `GET /api/category/:slug` ignores `category` and `vehicleTypes`. | `listing-grid.tsx:425` ↔ `carController.js:1022` |
| F-07 | `X-Meta-Event-Id/-FBP/-FBC` on `POST /api/reservations` are CORS-allowed but read nowhere in the backend | No server-side CAPI dedup today. Headers must still be sent (API-R1/R6). | `booking-detail.tsx:1280` ↔ `app.js:399` |
| F-08 | `POST /api/reservations` multipart `deliveryFee` is ignored (server recomputes from config); `client` is the identity fallback when no token (guest sends `""`) | — (documented so nobody "cleans up" these fields) | `reservationController.js:481,345` |
| F-09 | `resume-payment` can answer `NOT_ONLINE` (400) and `EXPIRED_CART` (410); `resumeErrorKey` maps neither | Those carts show the generic error, and because the key is `generic` the list is **not** re-read, so the card keeps offering «Reprendre» (§1.6 RES-4). | `paymentReservationService.js:321,338` ↔ `abandonedCart.ts` |
| F-10 | Duplicate requests by construction | Vehicle page: `GET /api/client/cars/:id` ×2 (router + page), ratings ×2, average-ratings ×2 per id (two identical effects). Activity detail: a second GET after URL canonicalisation. Global: partner status and ChatBubble stats refetch on every `client` identity change. All are **legacy behaviour the goldens must keep** (API-R5). | `ListingDetailsRouter.tsx:18`, `listingDetails.tsx:832,914`, `ActivityDetails.tsx:69` |
| F-11 | `/api/payments/create-intent` has **no auth middleware** | Only the DEAD `/pages/payment-test` calls it. Security note for the owner (memory "B1"), out of scope. | `paymentRoutes.js:14` |
| F-12 | `npm run build` runs `postbuild` → `src/scripts/generate-sitemap.mjs`, which calls the live API (`/api/cars/sitemap` → 401 via `/cars/:id` staff route, `/api/client/activities/sitemap`) | Any CI/gate using `npm run build` hits production. Use `npx --no-install react-scripts build` (no `postbuild`). | `package.json:68` |

---

## §1 Endpoint inventory (one row per call site)

Columns: **id · method · path · client · auth · request · headers · response read · statuses handled → UI · caller · RV page / hook · frozen**. "toast/alert/msg" = what the user sees. Untranslated English strings are listed as they are (CLAUDE.md French rule applies to RV only).

### 1.1 Client auth

| id | m | path | client | auth | request | headers | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| API-AUTH-1 | POST | `/api/client/auth/login` | axios | none | JSON `{email:string, password:string}` | — | `token`, `client`, `message` → `setSession(token)` (`localStorage.jwt_token`), `setUser(client)` (`auth_client`) | any error → `Error(message)` with `.status`, `.code`, `.response`. login.tsx: toast `Login failed: <message>`; AuthGate: code map `INVALID_CREDENTIALS`/`ACCOUNT_NOT_FOUND`/`GOOGLE_AUTH_ACCOUNT`, 429, ≥500, network | `authService.ts:50` `login` via `AuthContext.login` ← `login.tsx:51`, `signup.tsx:51`, `AuthGate.tsx:114,117` | `auth` `useLoginForm`; `vehicle` AuthGate; `exp*` ActivityAuthModal | yes |
| API-AUTH-2 | POST | `/api/client/auth/register` | axios | none | JSON `{clientname, email, password, marketingConsent:boolean (default true)}` | — | `token`, `client` (note `client.clientName`, camelCase) | error code `EMAIL_EXISTS` (409) → AuthGate «Cet e-mail est déjà utilisé…»; signup.tsx toast `response.data.message` or `Registration failed!` | `authService.ts:30` via `AuthContext.register` ← `signup.tsx:48`, `AuthGate.tsx:116` | `auth` `useRegisterForm`; AuthGate | yes |
| ↳ sequence | | register **then** login | | | Both callers call `login(email,password)` right after `register` → **2 POSTs** per sign-up (F-25 in §2). | | | | | | |
| API-AUTH-3 | POST | `/api/client/auth/google` | axios | none (`withCredentials:true`) | JSON `{credential:string}` (Google ID token) | — | `token`, `client` → `setSession`, `storeUser` (also removes legacy `client` key) | rejects → login/signup toast `translations.SignIn.googleError`; AuthGate catches silently | `AuthContext.tsx:107` ← `login.tsx:129`, `signup.tsx:132`, `AuthGate.tsx:420` | `auth` `useLoginForm`; AuthGate | yes |
| API-AUTH-4 | GET | `/api/client/auth/me` | axios | req·hand (skips if no token) | — | — | whole object merged into session (`mergeClient`: keeps `clientId`+`_id`) | any error → console only, session kept | `AuthContext.tsx:168` `refreshClientData` ← `profile.tsx:103` (on auth), `home-one.tsx:486` (marketing accept) | `profile` `useProfile`; `home` | yes |
| API-AUTH-5 | GET | `/api/client/auth/me` | fetch | req·hand | — | — | `json()` merged into the form seed | `!ok` → keep local seed; network → ignore | `EditProfileModal.tsx:151` (on open) | `profile` `useProfile` (edit) | no |
| API-AUTH-6 | POST | `/api/client/auth/forgot-password` | axios | none | JSON `{email}` | — | `data.message` (toast) | error → toast `error.message` (server `message` or `Error requesting password reset`) | `authService.ts:68` ← `forgotpassword.tsx:20` → navigate login | `auth` `useForgotPassword` | yes |
| API-AUTH-7 | POST | `/api/client/auth/reset-password` | axios | none | JSON `{clientId:<?id>, token:<?token>, password}` (from `?id=&token=`) | — | — | error → toast `err.message` (always 404 today, F-01) | `authService.ts:77` ← `resetpassword.tsx:66` | `auth` `useResetPassword` | yes |
| API-AUTH-8 | POST | `/api/client/auth/profile/update` | fetch | req·hand | **multipart** (only changed fields): `dateOfBirth` (YYYY-MM-DD or ""), `phoneNumber` (`+212…` or ""), `clientname`, `bio`, `profilePicture` (File ≤10 MB) or `removeProfilePicture="true"` | — | `payload.client` → `onUpdate` (`updateClient`) | `!ok` → msg `payload.message` or generic; HTML body tolerated (`json().catch`) | `EditProfileModal.tsx:291` | `profile` `useProfile` | no |
| API-AUTH-9 | POST | `/api/client/auth/profile/update` | axiosInstance | req·icp | JSON `{languages:[{name,level}]}` | — | `data.client` → `updateClient` | error → `langError` = `response.data.message` / `t.languages.error` | `profile.tsx:237` `saveLanguages` | `profile` `useProfile` | no |
| API-AUTH-10 | PATCH | `/api/client/auth/marketing-consent` | fetch | req·hand (`Bearer null` if missing) | JSON `{marketingConsent:true}`; `Content-Type: application/json` | — | nothing (always calls `onAccept`) | all outcomes → `onAccept()` → `refreshClientData` (AUTH-4) | `MarketingConsentModal.tsx:24` ← `home-one.tsx:757` | shell (`MarketingConsentModal`) / `home` | no |
| API-AUTH-11 | GET | `/api/client/auth/partner/status` | axios | req·hand (skips without token) | — | — | `partnerStatus`, `dashboardUrl` | error → console | `header.tsx:67` (effect on `[isAuthenticated, client]`) | shell header (`hd`) | no |
| API-AUTH-12 | GET | `/api/client/auth/partner/status` | axiosInstance | req·icp | — | — | `partnerStatus` (default `none`), `dashboardUrl` | error → «Devenir partenaire» | `profile.tsx:148` | `profile` `useProfile` | no |

### 1.2 Vehicles

| id | m | path | client | auth | request | headers | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| API-VEH-1 | GET | `/api/client/cars-by-city` | axios | none | `?sortBy=pricePerDay&order=asc`; AbortController | — | `citiesWithCars[]` (`{_id: city, cars[]}`) | any (not cancel) → toast `Failed to load data.` | `home-one.tsx:321` (Promise.all with VEH-2, VEH-3) | `home` `useHomePage` | no |
| API-VEH-2 | GET | `/api/client/bikes` | axios | none | no query (unpaged → `{bikes,total}`) | — | `bikes[]` | error swallowed (`.catch(()=>null)`) | `home-one.tsx:329` | `home` `useHomePage` | no |
| API-VEH-3 | GET | `/api/categories` | axios | none | — | — | array of `{_id,name,slug,type,image}`; filtered by `type` (`cars` default/`bikes`) | fails the Promise.all → toast above | `home-one.tsx:330` | `home` `useHomePage` | no |
| API-VEH-4 | GET | `/api/categories` | axios | none | — | — | array | console | `listing-grid.tsx:368` (mount) | `results` `useListingResults` | no |
| API-VEH-5 | GET | `/api/client/available-cars` | axios | none | `city, page, limit, sortBy (createdAt\|pricePerDay\|deposit), order (asc\|desc)` + filter params (`vehicleTypes` csv, `transmission` Capitalised, `minPrice`,`maxPrice` (only if ≠1000/27000), `fuelType` csv, `category` csv, `seats` (if ≠2)) + URL params `startDate, returnDate, pickupTime, returnTime, seats (Number), transmission, fuelType, delivery` (only if present). AbortController | — | `cars[]`, `totalPages` | non-abort → toast `Error fetching available vehicles` | `listing-grid.tsx:440` `fetchAvailableCars` (when `?city=`) — parallel with VEH-6 | `results` `useListingResults` | no |
| API-VEH-6 | GET | `/api/client/bikes/available` | axios | none | `city, sortBy, order` + `startDate, returnDate, pickupTime, returnTime, fuelType` if present | — | `bikes[]` (merged after cars) | error → treated as `{bikes:[]}` | `listing-grid.tsx:441` | `results` | no |
| API-VEH-7 | GET | `/api/category/:categorySlug` | axios (via `loadCars`) | none | `page, limit, sortBy, order` + filter params | — | `cars ?? bikes`, `totalPages` | toast `Error fetching cars` (inner) | `listing-grid.tsx:469` → `loadCars:101` | `results` | no |
| API-VEH-8 | GET | `/api/client/cars` | axios (via `loadCars`) | none | `page, limit, sortBy, order` + filter params | — | `cars`, `totalPages` | toast `Error fetching cars` | `listing-grid.tsx:487` | `results` | no |
| API-VEH-9 | GET | `/api/client/bikes` | axios (via `loadCars`) | none | `page, limit, sortBy, order` (+`city` if set) — `?type=bikes` mode | — | `bikes`, `totalPages` | toast `Error fetching cars` | `listing-grid.tsx:502` | `results` | no |
| ↳ cache | | VEH-7/8/9 | | | `loadCars` keeps a 5-min in-memory cache keyed by endpoint+sorted params: revisiting the same page/filters makes **no request**. | | | | | | |
| API-VEH-10 | GET | `/api/client/cars/:id` | axiosInstance (absolute `${BASE}` URL) | opt·icp | — | — | only success/failure (type detection) | fail → VEH-11 | `ListingDetailsRouter.tsx:18` | `vehicle` `useVehicleDetail` (router) | no |
| API-VEH-11 | GET | `/api/client/bikes/:id` | axiosInstance (absolute) | opt·icp | — | — | success/failure | fail → «Vehicle not found» (English), renders car page | `ListingDetailsRouter.tsx:23` | `vehicle` | no |
| API-VEH-12 | GET | `/api/client/cars/:id` | axios | none | — | — | whole car (`agencyId`, `brand`, `subBrand`, `pricePerDay`, `minRentalDays`, `engineCC`, `images`, `city`, `seats`, `transmission`, `fuelType`, `gearType`, `deposit`, `registrationYear`, `dayPrice`, `pricingTiers`) | fail → VEH-13 | `listingDetails.tsx:944` `fetchVehicleDetails` | `vehicle` `useVehicleDetail` | no |
| API-VEH-13 | GET | `/api/client/bikes/:id` | axios | none | — | — | same + `pricingTiers`, `subBrand.images` | both fail → console | `listingDetails.tsx:990` | `vehicle` | no |
| API-VEH-14 | GET | `/api/seasonal-pricing` | axios | none | `agencyId, brand (name), subBrand (name), vehicleType (car\|bike)` | — | `commissionPct`, `data.intervals[]` (`start,end,basePricePerDay,isActive`) → price ×(1+pct/100), ceil, active only | error ignored (base price) | `listingDetails.tsx:965` (car), `:1011` (bike) | `vehicle` | no |
| API-VEH-15 | GET | `/api/client/cars/:id/check-availability` | axios | none | `startDate, returnDate` (`yyyy-MM-dd` **local**), `pickupTime, returnTime` (`HH:mm`, default `getDefaultTime()`) | — | `available` | true → ReservationContext pre-fill → navigate `/pages/booking-detail/:id`; false → AvailableCarsModal + link; error → modal «An error occurred while checking availability…» (English) | `listingDetails.tsx:690` `proceedReserve` (after min-stay check; after AuthGate for guests) | `vehicle` `useVehicleDetail` | no |
| API-VEH-16 | GET | `/api/client/bikes/:id/check-availability` | axios | none | same | — | `available` | same | `listingDetails.tsx:690` (when `car.engineCC !== undefined`) | `vehicle` | no |
| API-VEH-17 | GET | `/api/client/cars/:id/check-availability` | axios | none | `startDate, returnDate` via **`toISOString().slice(0,10)` (UTC)**, `pickupTime, returnTime`. Always the CAR endpoint, also for bikes | — | `available` | thrown to caller (edit modal error) | `booking-detail.tsx:446` `checkCarAvailability` (edit-search modal) | `checkout` `useBookingCheckout` | no |
| API-VEH-18 | GET | `/api/client/available-cars` | axios | none | `city, startDate, returnDate, pickupTime, returnTime` | — | `cars[]` (or raw data) | error → `t.loadError` / «Unable to load alternative cars.» | `AvailableCarsModal.tsx:53` (on open) | `vehicle` (alternatives) | no |
| API-VEH-19 | GET | `/api/client/vehicles-cross-sell` | axios | none | `limit=10` (+`city`) | — | `vehicles[]` (`_id, vehicleType, brand, subBrand, pricePerDay, pricePerDayDiscounted, images, city`) | console | `VehicleCrossSellRow.tsx:52` | `exp`, `expDetail`, `expDone` | no |

### 1.3 Agencies

| id | m | path | client | auth | request | headers | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| API-AGY-1 | GET | `/api/client/agencies/:agencyId` | axios | none | — | — | `agencyName, city, zone, logo, managerName, createdAt`, `longStayDiscounts ?? longStayDiscount` (never present, F-04) | warn | `listingDetails.tsx:950` (car) / `:996` (bike), before AGY-2 | `vehicle` | no |
| API-AGY-2 | GET | `/api/agency-rules/public/:agencyId` | axios | none | — | — | array; picks `isDefault` or `[0]`; `rules[].value` (bool / `{thresholdPerDay, pricePerKm}` / string), `clientOn`, `clientOff` | error → `[]` | `listingDetails.tsx:521` `fetchAgencyRules` (awaited after AGY-1) | `vehicle` | no |
| API-AGY-3 | GET | `/api/agencies/:agencyId` | axios | none | — | — | `deliveryPrice`, `deliveryEnabled` (bool or "true") | error → no delivery fee | `booking-detail.tsx:224` (effect on agencyId/startDate/returnDate) | `checkout` | no |
| API-AGY-4 | GET | `/api/cancellation-policies` | axios | none | — | — | array `{name, description, rules[{cutoffHours, refundPercentage, feeFixed}]}` | error → `[]` | `CancellationPolicyModal.jsx:16` (on show) ← `listingDetails.tsx:1223` | `vehicle` | no |
| API-AGY-5 | GET | `/api/agencies/name/:agencyName` (encoded) | fetch | none | — | — | whole agency | `!ok` → `Error("Agency fetch error: <status>")` → error state. **Always 401 in prod** (F-03) | `agency.tsx:92` | `agency` (legacy-only, D9) | no |
| API-AGY-6 | GET | `/api/agency/:agencyName` | fetch | none | — | — | array of cars | `!ok` → error state | `agency.tsx:102` (chained after AGY-5) | `agency` | no |
| API-AGY-7 | POST | `/api/agencyRequests` | axios | req·hand (pre-checks `isTokenExpired` → toast + navigate login) | **multipart**: `agencyName, managerName, phoneNumbers[]` (one entry per phone), `capacity, email, city, zone, address, agencyType` (cars\|…), optional `managerAvatar` (File) | — | `status === 201` → reset form, success modal, `trackAgencyLead({city, agency_name, manager_name}, eventId)` | error → toast `response.data.message` / «Oups, une erreur est survenue…» | `bacamepartner.tsx:194` | `partner` `usePartnerLead` | no |

### 1.4 Ratings

| id | m | path | client | auth | request | headers | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| API-RAT-1 | GET | `/api/cars/:id/ratings` | axiosInstance | opt·icp | — | — | array `{_id, clientId.clientname \| manualClientName, createdAt, averageRating, comment}` (agency-wide list) | console | `listingDetails.tsx:898` — **fired twice per id** (effects `:832` and `:914`) | `vehicle` | no |
| API-RAT-2 | GET | `/api/cars/:id/average-ratings` | axiosInstance | opt·icp | — | — | `averageRating`, `totalReviews` | console | `listingDetails.tsx:908` — twice per id | `vehicle` | no |
| API-RAT-3 | POST | `/api/cars/:id/ratings` | axiosInstance | req·icp (form only rendered when authenticated) | JSON `{service, carCondition, valueForMoney, carPerformance, cleanliness:number 1-5, comment:string}` | — | `status === 201` → toast «Rating submitted successfully!», reset, re-fetch RAT-1/RAT-2 | non-201 → `alert`; error → `alert("Failed to submit rating: …")`; 400 when comment empty (F-22) | `listingDetails.tsx:852` `handleSubmit` | `vehicle` | no |
| API-RAT-4 | POST | `/api/cars/:carId/ratings` | axiosInstance | req·icp | JSON same 5 scores + `comment` (trimmed, required client-side) | — | — | error → toast `response.data.message` / `ratingModal.error` | `RatingModal.tsx:108` ← `home-one.tsx:748`, `reservationsHistory.tsx:1059` | `home`, `trips` `useTrips` | no |
| API-RAT-5 | GET | `/api/ratings/client` | axiosInstance | req·icp | — | — | array; `carId` populated → `indexRatingsByCarId` → `hasRating`/`userRating` | swallowed | `reservationsHistory.tsx:309` `hydrateVehicleRatings` (after STA-2 success) | `trips` `useTrips` | no |
| API-RAT-6 | GET | `/api/ratings/client` | axiosInstance | req·icp | — | — | array (summary, filters, `carId.{brand,subBrand,city,images,agencyId.agencyName}`) | msg «Impossible de charger vos avis.» | `userreview.tsx:144` | `reviews` `useReviews` | no |
| API-RAT-7 | GET | `/api/ratings/client` | axiosInstance | req·icp | — | — | `carId._id \| carId` match | console | `useCompletedReservationCheck.ts:51` (only if STA-5 finds a completed past reservation) | `home` | yes |
| API-RAT-8 | DELETE | `/api/ratings/:ratingId` | axiosInstance | req·icp | — (after `window.confirm`) | — | — | toast «Avis supprimé.» / «La suppression de l'avis a échoué.» | `userreview.tsx:181` | `reviews` | no |

### 1.5 Wishlist (vehicles and activities)

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|
| API-WL-1 | GET | `/api/wishlist` | axiosInstance | req·icp (only when authenticated) | — | array of vehicles → ids (`_id`) | console | `home-one.tsx:379` | `home` `useHomePage` | no |
| API-WL-2 | POST / DELETE | `/api/wishlist/:carId` | axiosInstance | req·icp (guest → navigate `/authentication/register`, no request) | — | — | console (400 «already in wishlist» swallowed) | `home-one.tsx:406,413` | `home` | no |
| API-WL-3 | GET | `/api/wishlist` | axiosInstance | req·icp | — | ids | console | `listing-grid.tsx:565` | `results` | no |
| API-WL-4 | POST / DELETE | `/api/wishlist/:carId` | axiosInstance | req·icp (guest → register) | — | — | console | `listing-grid.tsx:588,594` | `results` | no |
| API-WL-5 | POST / DELETE | `/api/wishlist/:carId` | axiosInstance | req·icp (guest → register) | — | — | console | `AvailableCarsModal.tsx:70,73` | `vehicle` | no |
| API-WL-6 | GET | `/api/wishlist` | axiosInstance | req·icp | — | full vehicle objects + ids | console | `userwishlist.tsx:44` | `favs` `useWishlist` | no |
| API-WL-7 | POST / DELETE | `/api/wishlist/:carId` | axiosInstance | req·icp | — | DELETE also removes the card | console | `userwishlist.tsx:70,74` | `favs` | no |
| API-WL-8 | GET | `/api/wishlist` | axiosInstance | req·icp | — | first 3 | `[]` | `profile.tsx:207` | `profile` | no |
| API-WL-9 | GET | `/api/wishlist` | axiosInstance | req·icp | — | ids | console | `agency.tsx:125` | `agency` | no |
| API-WL-10 | POST / DELETE | `/api/wishlist/:carId` | axiosInstance | req·icp | — | — | console | `agency.tsx:152,157` | `agency` | no |
| API-WL-11 | GET | `/api/activity-wishlist` | axiosInstance | req·icp, **only if `ACTIVITIES_ENABLED`** | — | array of activities | console | `userwishlist.tsx:54` | `favs` | no |
| API-WL-12 | DELETE | `/api/activity-wishlist/:activityId` | axiosInstance | req·icp | — | — | console | `userwishlist.tsx:84` | `favs` | no |
| API-WL-13 | GET | `/api/activity-wishlist` | axiosInstance | req·icp | — | ids | ignored | `ActivityGrid.tsx:74` | `exp` `useActivityGrid` | no |
| API-WL-14 | POST / DELETE | `/api/activity-wishlist/:activityId` | axiosInstance | req·icp (guest → ActivityAuthModal, then resumed) | — | — | ignored | `ActivityGrid.tsx:83,86` | `exp` | no |
| API-WL-15 | GET | `/api/activity-wishlist` | axiosInstance | req·icp (after activity loads) | — | `some(_id === activity._id)` | ignored | `ActivityDetails.tsx:93` | `expDetail` `useActivityDetail` | no |
| API-WL-16 | POST / DELETE | `/api/activity-wishlist/:activityId` | axiosInstance | req·icp (guest → auth modal, resumed) | — | — | ignored | `ActivityDetails.tsx:102,105` | `expDetail` | no |

### 1.6 Reservations (vehicles)

| id | m | path | client | auth | request | headers | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|---|
| API-RES-1 | POST | `/api/reservations/quote` | axios | opt·hand (deliberately not axiosInstance: no logout on 401) | JSON `{car:<id>}` or `{bike:<id>, vehicleType:"bike"}`, `startDate, returnDate` (`YYYY-MM-DD` local), `pickupTime, returnTime` (default `"12:00"`), `rentalType` (`pickup\|delivery`) — **no coupon** | — | if `success && isFinite(agencyRevenue)`: `totalPrice, platformFee, agencyRevenue` | any error → `quote=null` (pay disabled, «calcul…»). Guest → 401 (F-02) | `booking-detail.tsx:310` — **only when `onlinePaymentMode === "commission_only"`**; refetch on vehicle/dates/times/rentalType change | `checkout` `useBookingCheckout` (D1 may extend) | no |
| API-RES-2 | POST | `/api/reservations` | axios | opt·hand | **multipart** `FormData`, fields in this order: `car`+`vehicleType="car"` \| `bike`+`vehicleType="bike"`; `client` (clientId or `""`); `rentalType`; `sameReturnLocation` ("true"/"false"); `startDate`, `returnDate` (`formatDateLocal`); `totalPrice` (`finalSubtotal.toFixed(2)`); if delivery+location: `deliveryLocation`, `deliveryFee`; `returnLocation` (""); `pickupTime`, `returnTime` (default "12:00"); `firstName`, `lastName`, `country` (name), `city`, `email`, `phoneNumber`, `driverLicenceAge`, `termsAccepted` ("true"/"false"); `paymentMethod` (`resolvePaymentMethod("card")` = `online_payment`); `currency` (`effectiveCurrency`, online only); `couponCode` (UPPERCASE, if any) | `X-Meta-Event-Id` (`crypto.randomUUID()` or random base36), `X-Meta-FBP` (cookie `_fbp` or ""), `X-Meta-FBC` (cookie `_fbc` or ""), `Authorization` if token | `data.data` (reservation: `_id, totalPrice, startDate, pickupTime, payment.chargedPortionMad`), `data.payment.{clientSecret, paymentIntentId, amount, currency, zeroFee}` | `zeroFee` → navigate `/pages/booking-success` `{state:{reservation}}`; no `clientSecret` → `Error("clientSecret manquant")`; **503** → apiError `response.data.message` or «Devise temporairement indisponible, réessayez ou payez en MAD.»; other → `response.data.message` or `bookingDetails.toastMessages.reservationFailed` (400 `minRentalDays`, 409 `AGENCY_NOT_BOOKABLE` / no unit, 502 intent) | `booking-detail.tsx:1280` `createReservation` ← `handleConfirmAndPay` (after `trackStd("InitiateCheckout")`, `validateFields`, `canSubmitPayment`, expired-token check → `redirectToLogin`); then `trackStd("Purchase", {value: finalPrice×0.10, currency:"MAD", contents:[{id: car._id, quantity: days, item_price}]}, eventId)` | `checkout` `useBookingCheckout` | no |
| ↳ intent reuse | | | | | `payloadKey` = JSON of `{vehicle, start, end, pickupTime, returnTime, total, coupon, currency, rentalType, deliveryLocation}`. Same key + stored `clientSecret` → reopen PaymentModal, **no request**. Different key → RES-3 (fire-and-forget) **then** a new RES-2. | | | | | | |
| API-RES-3 | PATCH | `/api/reservations/:id/abandon-payment` | axiosInstance | req·icp | no body | — | — | errors swallowed | `booking-detail.tsx:782` | `checkout` | no |
| API-RES-4 | PATCH | `/api/reservations/:id/resume-payment` | axiosInstance | req·icp | JSON `{currency}` (**selected** `currency`, not `effectiveCurrency`) | — | flat: `clientSecret, paymentIntentId, amount, currency, zeroFee` | `zeroFee \|\| !clientSecret` → refetch STA-2; error → `resumeErrorKey(response.data.code)` → `reservationsHistory.cart.errors.{expired\|alreadyPaid\|notResumable\|rateUnavailable\|generic}`; refetch STA-2 unless key is `generic`/`rateUnavailable` (F-09: `NOT_ONLINE`, `EXPIRED_CART` → generic, no refetch) | `reservationsHistory.tsx:557` `handleResumeCart` → PaymentModal | `trips` `useTrips` | no |
| API-RES-5 | PATCH | `/api/reservations/:id/hide` | axiosInstance | req·icp | no body | — | — | success → refetch STA-2; error → `cart.errors.delete` | `reservationsHistory.tsx:613` | `trips` | no |
| API-RES-6 | PATCH | `/api/reservations/:id/client-cancel` | axiosInstance | req·icp+hand | JSON `{reason:string, note?:string (omitted if empty)}` + `alertAnswers {supportReachedOut, supportReachedOutNote, foundCheaperCar, …}` only when pickup ≤ 48 h | `Authorization` hand-attached too | `success`, `message`, `refund {refunded, released, amount, pct, status, reason}`, `data.payment.currency` | `!success` → `message`; refund ≠ `no_online_payment` → result step text; error → `response.data.message` / «Impossible de joindre le serveur…» | `CancelReservationModal.tsx:93` | `trips` | no |
| API-RES-7 | POST | `/api/reservations/:id/request-extension` | axiosInstance (absolute `${BASE}` URL) | req·icp | JSON `{newReturnDate: toISOString().split('T')[0] (UTC), newReturnTime, reason (trimmed)}` | — | `success` → toast «Demande d'extension soumise avec succès!» | error → toast `response.data.message` / «Erreur lors de la demande» | `ExtendReservationModal.tsx:85` | `trips` | no |
| API-RES-8 | GET | `/api/reservations/:id/voucher.pdf` | axiosInstance | req·icp | `responseType:'blob'` | — | Blob → download `bon-reservation-<voucher.code>.pdf` | alert «Impossible de télécharger le bon de réservation…» | `reservationsHistory.tsx:655` (button when `voucher.code`) | `trips` | no |
| API-RES-9 | GET | `/api/reservations/client` | axiosInstance | req·icp | — | — | `data.data` | console | `userbookings.tsx:38` | DEAD candidate `/user/user-bookings` (route auditor decides) | no |

### 1.7 Payments

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|
| API-PAY-1 | GET | `/api/payments/config` | axiosInstance | opt·icp | — (only when `open && clientSecret`) | `configured`, `publishableKey` → `loadStripe` | `!configured` → «Le paiement en ligne n'est pas disponible pour le moment.»; error → «Impossible de charger le module de paiement.» | `PaymentModal.tsx:157` ← booking-detail, reservationsHistory, ActivityBookingCheckout | `checkout`, `trips`, `expCheckout` (reused as is) | **yes** |
| API-PAY-2 | POST | `/api/payments/finalize` | axiosInstance | opt·icp | JSON `{paymentIntentId}` (after Stripe `confirmPayment` → `requires_capture`/`succeeded`) | ignored | errors swallowed (webhook backstop) | `PaymentModal.tsx:98` | same | **yes** |
| API-PAY-3 | GET | `/api/payments/config` | axiosInstance | opt·icp | — | `publishableKey` | — | `payment-test.tsx:97` | DEAD `/pages/payment-test` | no |
| API-PAY-4 | POST | `/api/payments/create-intent` | axiosInstance | opt·icp | JSON `{amountMad, description:"Paiement test CARDND"}` | `clientSecret` | `response.data.detail` | `payment-test.tsx:118` | DEAD | no |

### 1.8 Coupons, config, FX, stats

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|
| API-CPN-1 | GET | `/api/coupons/check` | axios | none | `?code=<trimmed, as typed>` (empty → no request, msg `coupon.messages.enterCode`) | `success`, `data.{id\|_id, code, label, partnerName, clientDiscountPct, partnerCommissionPct, validFrom, validUntil}`; `couponCode := data.code` | `!success` → `data.message` / `coupon.messages.invalidGeneric`; error (404/400) → `response.data.message` / same | `booking-detail.tsx:622` `handleApplyCoupon` | `checkout` `useBookingCheckout` | no |
| API-CFG-1 | GET | `/api/config/platform` | axios | none | — (cached **once per page load**; a failure clears the cache) | `minRentalDays` (sanitised ≥1) | never rejects → fallback `{minRentalDays:1}` | `platformConfigService.ts:30` ← `listingDetails.tsx:401` | `vehicle` | **yes** |
| API-CFG-2 | GET | `/api/config/platform` | axios | none | — (separate, **uncached**) | `onlinePaymentMode` → `normalizeOnlinePaymentMode` | warn → keeps `full` | `booking-detail.tsx:256` | `checkout` | no |
| API-FX-1 | GET | `/api/currency/rates` | axios | none | — (app-wide, once per load) | `rates.EUR`, `rates.USD` | warn → MAD display (`effectiveCurrency` falls back to MAD) | `CurrencyContext.tsx:73` | shell (every page) | **yes** |
| API-STA-1 | GET | `/api/stats/client/dashboard` | axiosInstance | req·icp | — | `summary.{totalReservations,totalReviews,overallRating}` | zeros | `profile.tsx:120` | `profile` | no |
| API-STA-2 | GET | `/api/stats/client/reservations` | axiosInstance | req·icp+hand (no token → navigate login, no request) | — | `success`, `data[]` (vehicles + activities: `_id, supplyType, status, car\|bike\|activity, startDate, returnDate, pickupTime, totalPrice, paymentMethod, payment, voucher.code, activityDetails, activityRating, extensionRequested, extensionRequest.status, createdAt`) sorted by `createdAt` desc | `!success` → Error(message); 401 → navigate login (normally pre-empted by the interceptor); other → page error `response.data.message` / `message` / «Failed to load reservations» | `reservationsHistory.tsx:337` `fetchReservations` (+ after RES-4/5, ACT-13) | `trips` `useTrips` | no |
| API-STA-3 | GET | `/api/stats/client/reservations` | axiosInstance | req·icp | — | `data[]` → filter activities unless `ACTIVITIES_ENABLED`, sort by `startDate`, top 3 | `[]` | `profile.tsx:174` | `profile` | no |
| API-STA-4 | GET | `/api/stats/client/reservations` | axiosInstance | req·icp | — (effect on `[isAuthenticated, client]`) | active = pending/confirmed rules → bubble reachable + tooltip | swallowed | `ChatBubble.tsx:104` (mounted in `router.tsx:95`, **every page**) | shell (bubble) | **yes** |
| API-STA-5 | GET | `/api/stats/client/reservations` | axiosInstance | req·icp | — (2 s after mount; skipped if `sessionStorage.rating_modal_shown_<clientId>`) | first `status==='completed' && returnDate < now` → RAT-7 | console | `useCompletedReservationCheck.ts:30` ← `home-one.tsx` | `home` | **yes** |

### 1.9 Activities

All `/api/client/activities*`, `cross-sell`, `POST activity-reservations`, `POST activity-eligibility`, `activity-wishlist` are behind `activitiesPublicGate` (404 `{message:'Not found'}` when `ACTIVITIES_PUBLIC_ENABLED=false`). The front additionally hides the vertical with `ACTIVITIES_ENABLED` (`REACT_APP_ACTIVITIES_ENABLED !== 'false'`).

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|
| API-ACT-1 | GET | `/api/client/activities` | axios | none | `city` (`?city=`), `categoryId` (`?categoryId=`) if present; AbortController | array (`scheduleTemplate.weeklyPattern`, `ratingStats.avg`, card fields) | console | `ActivityGrid.tsx:136` (effect on city/categoryId) | `exp` `useActivityGrid` | no |
| API-ACT-2 | GET | `/api/client/activities/public/:publicId` (encoded) | axios | none | — | whole activity; `publicId` → canonical-path `navigate(replace)` **which re-runs the effect → a second GET** (F-10) | msg `response.data.message` / «Activité introuvable» | `ActivityDetails.tsx:72` | `expDetail` `useActivityDetail` | no |
| API-ACT-3 | GET | `/api/client/activities/:id` (encoded) | axios | none | — (legacy `/activities/details/:id`) | same; then canonical redirect → ACT-2 | same | `ActivityDetails.tsx:73` | `expDetail` | no |
| API-ACT-4 | POST | `/api/client/activities/:id/quote` | **axiosInstance if `eligibilityGrantId` else axios** (dynamic import) | grant → req·icp; else none | JSON `{participantCount:{adults, children (0), infants (0)}}` + `eligibilityGrantId`, `optionId`, `slotId`, `date`, `startTime`, `selectedAddons:[{name}]` (if any), `pickup {address, geo, placeId}` — each only if set. Debounced 250 ms; only the last ticket writes | `optionId, scheduleId, slotId, currency, total, compareAtMinor, seats, breakdown[{kind,label,quantity,freeCount,unitMinor,amountMinor}], bookable, blockedBy, cutoffAt, pickupRequired, pickupSelection{covered,reason,surchargeMinor}` | → `QuoteError(message, status, code)`; UI shows server French message / «Le tarif n'a pas pu être calculé…»; quote null → pay disabled | `activityQuote.ts:100` ← `useActivityQuote.ts:43` ← `ActivityDetails.tsx:158` `{optionId,date,startTime,participants}`, `ActivityBookingCheckout.tsx:200` (full selection; enabled only when `!eligibility.requested \|\| grantId`) | `expDetail`, `expCheckout` | **yes** |
| API-ACT-5 | GET | `/api/client/activities/:id` | axios | none | — (Promise.all with ACT-6) | activity; default option | msg `response.data.message` / «Activité introuvable» | `ActivityBookingCheckout.tsx:123` | `expCheckout` `useActivityCheckout` | no |
| API-ACT-6 | GET | `/api/client/activities/:id/slots` | axios | none | — | array `{_id, date, startTime, status, optionId}` → slot match on date+time+open+option | same | `ActivityBookingCheckout.tsx:124` | `expCheckout` | no |
| API-ACT-7 | POST | `/api/client/activity-reservations` | axiosInstance | req·icp (guest → ActivityAuthModal, resumed) | JSON `{activitySlotId, selectedOptionId, participantCount{adults,children,infants}, eligibilityGrantId (null ok), bookingAnswers{}, vehicleAllocation, physicalDetails{key: number[]}, participants:[{name (first = fullName, others ""), age:30, isChild:false}], selectedAddons:[{name}], pickup? , waiverAccepted, firstName, lastName (split of fullName), email, phoneNumber, country:"Maroc", city: activity.city, currency: effectiveCurrency}` | `reservation`, `payment.{clientSecret, paymentIntentId, amount, currency, zeroFee}` | `zeroFee` → navigate `/activities/booking-success/:id` `{state:{reservation, activity}}`; no secret → Error; any error (409/422/503…) → `alert(tb.error + message)` | `ActivityBookingCheckout.tsx:283` | `expCheckout` | no |
| API-ACT-8 | GET | `/api/client/activity-eligibility/:id` | axiosInstance | req·icp | — two triggers: resume (id from `localStorage["activity-eligibility:<key>"]`, on key/auth change) and «refresh» button | grant `{_id, status, reservation}` → `grantId = status==='approved' && !reservation ? _id : null` | resume error → removes the storage key; refresh error → `response.data.message` / `t.error` | `ActivityEligibilityRequest.tsx:20,30` | `expCheckout` `useActivityEligibility` | no |
| API-ACT-9 | POST | `/api/client/activity-eligibility` | axiosInstance | req·icp (guest → `onLogin`) | JSON `{activityId, optionId, date, participantCount, freeCount{adults,children,infants}, proofReference}` | grant → stored id; ignored if selection changed meanwhile | `response.data.message` / `t.error` | `ActivityEligibilityRequest.tsx:29` | `expCheckout` | no |
| API-ACT-10 | GET | `/api/client/activity-reservations/:id` | axiosInstance | req·icp | — (once per mount; refetches the voucher issued at finalize) | reservation (+ populated `activity`) | swallowed → not-found view | `ActivityBookingSuccess.tsx:108` | `expDone` `useActivityBookingSuccess` | no |
| API-ACT-11 | GET | `/api/client/activity-reservations/:id/voucher.pdf` | axiosInstance | req·icp | `responseType:'blob'` | Blob → `cardnd-voucher-<bookingId>.pdf` | swallowed | `ActivityBookingSuccess.tsx:196` | `expDone` | no |
| API-ACT-12 | GET | `/api/client/activity-reservations/:id/voucher.pdf` | axiosInstance | req·icp | blob | `cardnd-voucher-<voucher.code>.pdf` | alert «Impossible de télécharger le voucher…» | `reservationsHistory.tsx:638` | `trips` | no |
| API-ACT-13 | PATCH | `/api/client/activity-reservations/:id/cancel` | axiosInstance | req·icp (after `confirm('Annuler cette réservation ?')`) | no body | — → refetch STA-2 | alert `response.data.message` / «Erreur lors de l'annulation» | `reservationsHistory.tsx:629` | `trips` | no |
| API-ACT-14 | POST | `/api/client/activity-reservations/:id/rating` | axiosInstance | req·icp | JSON `{knowledge, fun, value, communication, accuracy:1-5, comment}` | — | `response.data.message` / `e.message` | `ActivityRatingModal.tsx:61` | `trips` | no |
| API-ACT-15 | POST | `/api/client/activity-reservations/:id/provider-tickets/resend` | axiosInstance | req·icp | no body (button only when `providerTickets.status==='issued'`) | — | msg `t.ticketSent` / `response.data.message` / `t.ticketError` | `ActivitySupplierContent.tsx:45` `ProviderTicketsPanel` ← `ActivityBookingSuccess` | `expDone` | no |
| API-ACT-16 | GET | `/api/client/cross-sell/activities` | axios | none | `city, limit` (+`from`, `to`); skipped when `!ACTIVITIES_ENABLED \|\| !city` | array | `[]` | `ActivityCrossSell.tsx:34` ← `ActivityDetails.tsx:760`, `ActivityBookingSuccess.tsx:469` | `expDetail`, `expDone` | no |
| API-ACT-17 | GET | `/api/categories?type=activities` | axios | none | literal query string; **only when `REACT_APP_ACTIVITY_CATEGORIES==='true'`** | array | console | `ActivityFilterModal.tsx:92` | `exp` | no |

### 1.10 Chat (all frozen)

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook |
|---|---|---|---|---|---|---|---|---|---|
| API-CHT-1 | POST | `/api/conversations` | axiosInstance | req·icp | no body (find-or-create support thread) | conversation | console | `chatApi.createConversation` ← `useClientChat.ts:138` (autoResume fallback after CHT-2 fails), `:157` (`startConversation`) | bubble; `messages` |
| API-CHT-2 | GET | `/api/conversations/my?channel=support` | axiosInstance | req·icp | `params:{channel:'support'}` | array → first not `resolved`/`archived` | error → CHT-1 | `useClientChat.ts:128` (autoResume, when `isReachable` / on messages page) | bubble; `messages` |
| API-CHT-3 | GET | `/api/conversations/my?channel=all` | axiosInstance | req·icp | `params:{channel:'all'}` | array (unread counts, `channel`, `agencyParty`, `lastMessage`) | console | `ChatInboxContext.tsx:155` `refresh` (on auth + on socket `chat:new_conversation`) — **every page when authenticated** | shell (badge), `messages` |
| API-CHT-4 | GET | `/api/conversations/:id` | axiosInstance | req·icp | — | conversation incl. `canWrite` | console | `useAgencyThread.ts:84` | bubble; `messages` |
| API-CHT-5 | GET | `/api/conversations/:id/messages` | axiosInstance | req·icp | `params:{limit:50}` or `{before:<oldest _id>, limit:50}` | `messages[]`, `hasMore` | console | `useClientChat.ts:101,173`, `useAgencyThread.ts:85,111` | bubble; `messages` |
| API-CHT-6 | POST | `/api/conversations/:id/messages` | axiosInstance | req·icp | JSON `{content}` | message (deduped by `_id`) | console / thrown (agency) | `useClientChat.ts:191`, `useAgencyThread.ts:126` | bubble; `messages` |
| API-CHT-7 | POST | `/api/conversations/:id/read` | axiosInstance | req·icp | JSON `{messageId}` (last message; also on every new non-client message) | — | ignored | `useClientChat.ts:108,276`, `useAgencyThread.ts:95` | bubble; `messages` |
| API-CHT-8 | POST | `/api/conversations/:id/bot-response` | axiosInstance | req·icp | JSON `{buttonId}` (optimistic select, reverted on error) | — | revert | `useClientChat.ts:245` | bubble; `messages` |
| API-CHT-9 | PATCH | `/api/conversations/:id/rate` | axiosInstance | req·icp | JSON `{rating:1-5}` | — → local `satisfactionRating` | console | `useClientChat.ts:263` | bubble; `messages` |

### 1.11 Content and chrome

| id | m | path | client | auth | request | response read | statuses → UI | caller | RV page / hook | frozen |
|---|---|---|---|---|---|---|---|---|---|---|
| API-CNT-1 | GET | `/api/blogs` | axios | none | — | array (`_id,title,authorName,createdAt,customUpdatedAt,mainImage,sections`) | console. **404 in prod** (F-05) | `bloglist.tsx:22` | `content` (chrome only) | no |
| API-CNT-2 | GET | `/api/blogs/:blogId` | axios | none | — | `data.post` | console. 404 in prod | `blogdetails.tsx:14` | `content` | no |
| API-CNT-3 | POST | `/api/newsletter/add` | axios | none | JSON `{email}` | — → toast «Subscribed successfully!» | toast `response.data.error` / «Something went wrong» (400 `Email already subscribed`) | `footer.tsx:47` | shell footer (`foot`) | no |
| API-CNT-4 | POST | `/api/send-email` | axios | none | JSON `{name, email, subject:"[URGENT] "? + label, message: ("Téléphone: …\n\n")? + message}` (backend also accepts `tel`, unused) | — → success modal | toast «Échec de l’envoi du message.» | `contact.tsx:262` | `/contact-us` legacy-only (D9) | no |

### 1.12 DEAD / unrouted call sites (not called at runtime, kept for completeness)

| id | m | path | why not called | file |
|---|---|---|---|---|
| API-DEAD-1 | GET | `/api/client/cars/:id` / `/api/client/bikes/:id` | `/pages/booking-checkout*` is a DEAD-route candidate; `CarCards` ignores `onRentNow`, so `listing-grid`'s `handleRentNow` never navigates there | `booking-checkout.tsx:66` |
| API-DEAD-2 | GET | `/api/agencies/:id` | same page | `booking-checkout.tsx:167` |
| API-DEAD-3 | GET/POST | `/api/categories`, `/api/client/available-cars`, `/api/client/cars`, `/api/wishlist[/:id]` | `listing-list.tsx` is imported by no route | `listing-list.tsx:121…310` |
| API-DEAD-4 | POST | `/api/reservations` (multipart) | `oldBooking-payment.tsx` is imported by no route | `oldBooking-payment.tsx:56` |
| API-DEAD-5 | | PAY-3, PAY-4, RES-9 | DEAD-route candidates (`/pages/payment-test`, `/user/user-bookings`) — final classification in `audit/ROUTES.md` | |

### 1.13 Call order per page (what a golden will contain on a cold load)

Global, every page: `GET /api/currency/rates`. When authenticated, also: `GET /api/conversations/my?channel=all`, `GET /api/stats/client/reservations` (ChatBubble), socket connect (§3); on pages using `common/header.tsx` (`PageLayout`, `UserLayout`): `GET /api/client/auth/partner/status`. If the bubble is reachable: `GET /api/conversations/my?channel=support` (+ CHT-5, CHT-7 when a thread exists) and a second socket.

| RV page | reads on load (order within the page) |
|---|---|
| `home` | VEH-1 ‖ VEH-2 ‖ VEH-3; WL-1 (auth); +2 s STA-5 → RAT-7 (auth, completed reservation, not yet prompted this session) |
| `results` | VEH-4; then one of VEH-7 (category slug) / VEH-5 ‖ VEH-6 (`?city=`) / VEH-9 (`?type=bikes`) / VEH-8; WL-3 (auth) |
| `vehicle` | VEH-10 (→ VEH-11 on 404); then VEH-12 → AGY-1 → AGY-2 → VEH-14 (→ bike: VEH-12 404 → VEH-13 → AGY-1 → AGY-2 → VEH-14); RAT-1 ×2, RAT-2 ×2; CFG-1; on reserve: VEH-15/16; AGY-4 on policy modal; VEH-18 + WL-5 on alternatives |
| `checkout` | AGY-3, CFG-2, (RES-1 if `commission_only`); CPN-1 on apply; on pay: (RES-3) → RES-2 → PAY-1 → (Stripe) → PAY-2 |
| `confirm` | none of its own |
| `trips` | STA-2 → RAT-5; actions RES-4/5/6/7/8, ACT-12/13/14, RAT-4, PAY-1/2 |
| `profile` | AUTH-4 ‖ STA-1 ‖ AUTH-12 ‖ STA-3 ‖ WL-8; AUTH-5 on edit open; AUTH-8 / AUTH-9 on save |
| `favs` | WL-6 ‖ WL-11 |
| `reviews` | RAT-6; RAT-8 on delete |
| `messages` | CHT-3 (provider), CHT-2 (support, `useClientChat(isAuthenticated)`), CHT-4 + CHT-5 on agency thread select |
| `partner` | AGY-7 on submit |
| `auth` | AUTH-1/2(+1)/3/6/7 on submit |
| `exp` | ACT-1, WL-13 (auth), VEH-19, (ACT-17 if categories visible) |
| `expDetail` | ACT-2/ACT-3 (+ re-fetch after canonical redirect), WL-15, ACT-4 (debounced), ACT-16, VEH-19 |
| `expCheckout` | ACT-5 ‖ ACT-6, ACT-4 (debounced), ACT-8 (remembered grant); ACT-9 on request; ACT-7 → PAY-1 → PAY-2 |
| `expDone` | ACT-10, VEH-19, ACT-16; ACT-11, ACT-15 on click |
| `agency` (legacy) | AGY-5 (→ 401, stops); WL-9 (auth) |
| `content` | CNT-1 / CNT-2 (blog only) |

### 1.14 Image URL builders (GET via `<img>`, matched by `**/api/**` in mocks)

| id | builder | used by |
|---|---|---|
| IMG-1 | `${BASE}/api${path}` where `path` = stored `/uploads/...` | `CarCard.tsx:60`, `MotoCard.tsx:69,73`, `listingDetails.tsx:1254,1279`, `booking-detail.tsx:945`, `booking-success.tsx:186`, `reservationsHistory.tsx:442`, `profile.tsx:73`, `userreview.tsx:319`, `VehicleCrossSellRow.tsx:99`, `ChatBubble.tsx:1224` |
| IMG-2 | `${BASE}/api/uploads/${file}` | `bloglist.tsx:57`, `blogdetails.tsx:53,74`, `agency.tsx:293`, `listing-list.tsx` (dead) |
| IMG-3 | `${BASE}/api/uploads/agencies/${logo}` | `listingDetails.tsx:1439` |
| IMG-4 | `${baseURL}/uploads/profile-pictures/${file}` (not under `/api`) | `userreview.tsx`, `profile.tsx`, `EditProfileModal.tsx` |
| IMG-5 | `resolveActivityImg(url)` → `${BASE}/${url}` (activity images `/uploads/activities/...`, not under `/api`) | `activityImgUtils.ts:16` (frozen) |

API-R7: RV `Img` takes the URL these builders return; the builders move verbatim into hooks or stay where they are.

### 1.15 Build-time calls (not runtime)

| id | m | path | caller |
|---|---|---|---|
| API-BLD-1 | GET | `/api/cars/sitemap` (or `CARS_SITEMAP_ENDPOINT`) — matches the staff route `/cars/:id` → 401 | `src/scripts/generate-sitemap.mjs:20` (`postbuild`) |
| API-BLD-2 | GET | `/api/client/activities/sitemap` (or `ACTIVITIES_SITEMAP_ENDPOINT`) | same, `:23` |

### 1.16 Seed reconciliation (API-CONTRACT §2, 83 table entries + 8 extra grep hits = 91)

| Seed entry | Status |
|---|---|
| client/auth `login`, `register`, `google`, `me`, `forgot-password`, `reset-password`, `profile/update`, `marketing-consent`, `partner/status` | AUTH-1…12 |
| client/auth `/:id` | **not called at runtime** — only mentioned in a comment (`AuthContext.tsx:157`); `refreshClientData` uses `/me` |
| `/api/client/cars`, `/cars/:p`, `/check-availability`, `/cars-by-city`, `/available-cars`, `/api/client/bikes`, `/bikes/:p`, `/bikes/:p/check-availability`, `/bikes/available` | VEH-1…18 |
| `/api/cars` (verify) | **not called at runtime** — `/api/cars` alone is never requested; `/api/cars/:p/ratings` & `/average-ratings` are RAT-1…4; `/api/cars/sitemap` is build-time BLD-1 |
| `/api/categories`, `/api/category/:p`, `/api/seasonal-pricing`, `/api/client/vehicles-cross-sell` | VEH-3/4, ACT-17, VEH-7, VEH-14, VEH-19 |
| `/api/agencies/:p`, `/api/agencies/name/:p`, `/api/agency/:p`, `/api/client/agencies/:p`, `/api/agency-rules/public/:p`, `/api/cancellation-policies`, `/api/agencyRequests` | AGY-1…7 (+DEAD-2) |
| `/api/cars/:p/ratings`, `/average-ratings`, `/api/ratings/:p`, `/api/ratings/client` | RAT-1…8 |
| reservations `POST /`, `/quote`, `/client`, `abandon-payment`, `resume-payment`, `client-cancel`, `hide`, `request-extension`, `voucher.pdf` | RES-1…9 (`/client` only from DEAD-candidate `userbookings`) |
| `/api/payments/config`, `/finalize` | PAY-1/2 |
| `/api/payments/create-intent` | PAY-4 — DEAD page only |
| `/api/coupons/check` | CPN-1 |
| `/api/config/platform`, `/api/currency/rates` | CFG-1/2, FX-1 |
| `/api/stats/client/dashboard`, `/reservations` | STA-1…5 |
| `/api/wishlist`, `/:p`, `/api/activity-wishlist`, `/:p` | WL-1…16 |
| `/api/client/activities`, `/:p`, `/public/:slug…` (actually `/public/:publicId`), `/:p/quote`, `/:p/slots` | ACT-1…6 |
| `/api/client/activities/sitemap` | build-time BLD-2, not runtime |
| `/api/client/cross-sell/activities` | ACT-16 |
| `/api/client/activity-eligibility`, `/:p` | ACT-8/9 |
| `/api/client/activity-eligibility/saved-grant` | **not called at runtime and does not exist in the backend** (no route, no controller) — seed error |
| `/api/client/activity-reservations` (POST), `/:p`, `/:p/cancel`, `/:p/provider-tickets/resend`, `/:p/rating`, `/:p/voucher.pdf` | ACT-7, 10…15 |
| `/api/conversations`, `/my`, `/:p`, `/:p/messages`, `/:p/bot-response`, `/:p/read`, `/:p/rate` | CHT-1…9 |
| `/api/blogs`, `/:p`, `/api/newsletter/add`, `/api/send-email` | CNT-1…4 |
| extra grep hits: `/api/uploads/`, `/api/uploads/agencies/`, `` `${BASE}/api${path}` `` | IMG-1…3 (not XHR) |
| extra grep hits in comments only: `/api/reservations/quote` (paymentFlow), `/api/stats/client/reservations` (ChatInboxContext comment), `/api/cars/:carId/ratings` (comments) | covered above |

---

## §2 Backend cross-check (read-only)

Mount lines are in `CarRent-back/app.js`. Middleware: `clientAuth` (client JWT required, 401 `{message}`), `authenticate` (client **or** staff JWT, 401 `{message}`), `authMiddlewareNeutral` = `middleware/authMiddleware.js` (client JWT required, 401 `{error}`), `optionalClientAuth` (inline, `reservationRoutes.js:13`: bad/missing token → guest), `activitiesPublicGate` (404 when `ACTIVITIES_PUBLIC_ENABLED==='false'`), `verifyToken` = staff (`middleware/auth.js`).

| ids | route (file:line, mount) | middleware | controller | mismatches / notes |
|---|---|---|---|---|
| AUTH-1 | `clientauthRoutes.js:31` (mount `app.js:732`) | — | `clientauthController.login` | 404 `ACCOUNT_NOT_FOUND`, 401 `INVALID_CREDENTIALS`, 400 `GOOGLE_AUTH_ACCOUNT` |
| AUTH-2 | `clientauthRoutes.js:30` | — | `register` (`:778`) | accepts `clientName`\|`clientname`; 409 `EMAIL_EXISTS`, 503 `DB_INDEX_CONFLICT`; response `client.clientName` (camel) vs login `clientname` — harmless because callers log in again (F-25) |
| AUTH-3 | `clientauthRoutes.js:44` | — | `authGoogle.googleAuth` | 401 `INVALID_GOOGLE_TOKEN`, 409 `ACCOUNT_CONFLICT`, 503 |
| AUTH-4/5 | `clientauthRoutes.js:42` | `authenticate` | `getClientData` | — |
| AUTH-6 | `clientauthRoutes.js:33` | — | `requestPassword` | e-mails a **code**; returns `{message, clientId}` (front ignores `clientId`) |
| AUTH-7 | `clientauthRoutes.js:34` | — | `resetPassword` (`:1065`) | **F-01**: front sends `token`, backend requires `code` → 404 always. `verify-reset-code` (`:32`) unused by web |
| AUTH-8/9 | `clientauthRoutes.js:47` | `clientAuth`, `uploadProfilePicture` (multer passes JSON through) | `updateProfile` | — |
| AUTH-10 | `clientauthRoutes.js:65` | `clientAuth` | `updateMarketingConsent` | — |
| AUTH-11/12 | `clientauthRoutes.js:48` | `clientAuth` | inline | returns also `agencyId`, `cta` (unread) |
| VEH-1 | `carRoutes.js:27` (mount `:713`) | — | `carController.getCarsByCity` | `sortBy/order` read |
| VEH-2/9 | `bikeRoutes.js:42` (mount `:716`) | — | `bikeController.getAllBikesClient` | unpaged when no `limit` (`{bikes,total}`) |
| VEH-3/4, ACT-17 | `categoryRoutes.js:36` (mount `:776`) | — | `getAllCategories` | `type` ∈ cars/bikes/activities |
| VEH-5, VEH-18 | `carRoutes.js:22` | — | `getAvailableCars` | `city` required (400). **F-06**: `delivery` ignored (`freeDelivery` expected). Reads `vehicleTypes, category, seats, fuelType, transmission, minPrice, maxPrice`. 200 with `blackout:true` + empty `cars` during a platform blackout |
| VEH-6 | `bikeRoutes.js:43` | — | `getAvailableBikesClient` | `city` required; returns `{bikes,total}` (no `totalPages`) |
| VEH-7 | `carRoutes.js:31` | — | `getCarsByCategory` | **F-06**: `category`, `vehicleTypes` ignored; reads `city, startDate…` (front never sends them here) |
| VEH-8 | `carRoutes.js:20` | — | `getAllCarsClient` | `vehicleTypes` ignored (F-06) |
| VEH-10/12 | `carRoutes.js:21` | — | `getCarByIdClient` | 404 `{message:'Car not found'}` |
| VEH-11/13 | `bikeRoutes.js:44` | — | `getBikeByIdClient` | 404 |
| VEH-14 | `seasonalPriceRoutes.js:9` (mount `:759`) | — | `seasonalPriceController.getGroup` | 400 if brand/subBrand missing; empty group when none |
| VEH-15/17 | `carRoutes.js:23` | — | `checkSpecificCarAvailability` | also returns `availableCount, totalUnits, pricing` (unread); 200 `available:false, blackout:true` in blackout |
| VEH-16 | `bikeRoutes.js:45` | — | `checkSpecificBikeAvailability` | — |
| VEH-19 | `clientVehicleCrossSell.js:6` (mount `:807`, before `clientRoutes /:clientId`) | — | `vehicleCrossSellController.getVehiclesCrossSell` | — |
| AGY-1 | `carRoutes.js:28` | — | `agencyController.getPublicAgency` (`:283`) | **F-04** `longStayDiscount` projection |
| AGY-2 | `agencyRulesRoutes.js:7` (mount `:779`) | — | `getPublicAgencyRules` | — |
| AGY-3 | `agencyRoutes.js:19` (mount `:664`, after activation routes `:661`) | — | `getAgency` | returns the full agency minus `email` (incl. `phoneNumbers`) — public over-exposure noted, out of scope |
| AGY-4 | `cancellationPolicyRoutes.js:14` (mount `:778`) | — | `getPolicies` | — |
| AGY-5 | `agencyRoutes.js:17` | `verifyToken, allStaff` | `getAgencyByName` | **F-03** staff only; front sends nothing |
| AGY-6 | `carRoutes.js:30` | — | `getCarsByAgencyName` | — |
| AGY-7 | `agencyRequestRoutes.js:10` (mount `:667`) | `clientAuth, uploadManagerAvatar` | `agencyRequestController.createAgencyRequest` | reads `phoneNumbers ?? phoneNumbers[] ?? phoneNumber`; 409 duplicate e-mail |
| RAT-1 | `ratingRoutes.js:12` (mount `:736`) | — | `getCarRatings` | agency-wide list (by design) |
| RAT-2 | `ratingRoutes.js:14` | — | `getCarAverageRatings` | — |
| RAT-3/4 | `ratingRoutes.js:9` | `clientAuth` | `createRating` | 400 if `comment` empty (F-22) |
| RAT-5/6/7 | `ratingRoutes.js:16` | `clientAuth` | `getClientRatings` | — |
| RAT-8 | `ratingRoutes.js:18` | `clientAuth` | `deleteRating` | 403 not owner |
| WL-1…10 | `wishlistRoutes.js:11-13` (mount `:740`) | `authMiddlewareNeutral` | `wishlistController` | 401 body uses `error` (not `message`); add duplicate → 400 (F-20) |
| WL-11…16 | `activityWishlistRoutes.js:13-15` (mount `:743`) | `activitiesPublicGate`, `authMiddlewareNeutral`-style | `activityWishlistController` | — |
| RES-1 | `reservationRoutes.js:66` (mount `:672`) | `authMiddlewareNeutral` | `getReservationQuote` (`:900`) | **F-02** auth required; also returns `deliveryFee, nights, converted` (unread); 400 `minRentalDays` |
| RES-2 | `reservationRoutes.js:62` | `multer.single('drivingLicenceDocument')`, `optionalClientAuth` | `createReservation` (`:343`) | **F-07** X-Meta headers unread; **F-08** `deliveryFee` ignored, `client` fallback; reads `coupon\|couponCode`, `currency` (online). Statuses: 400 (validation, `minRentalDays`, currency), 404, 409 `AGENCY_NOT_BOOKABLE` / no unit, 503 `RATE_UNAVAILABLE` (with `data`), 502 intent failure (with `data`) |
| RES-3 | `reservationRoutes.js:77` | `clientAuth` | `abandonPayment` | 400 if not awaiting payment (swallowed) |
| RES-4 | `reservationRoutes.js:80` | `clientAuth` | `resumePayment` (`:2578`) | flat response; codes `ALREADY_PAID` 409, `EXPIRED_CART` 410, `EXPIRED_DATES`/`NOT_RESUMABLE`/`NOT_ONLINE` 400, `RATE_UNAVAILABLE` 503, other 502 (**F-09**) |
| RES-5 | `reservationRoutes.js:83` | `clientAuth` | `hideReservation` | 400 if not a cart / carries money |
| RES-6 | `reservationRoutes.js:73` | `clientAuth` | `clientCancelReservation` | 400 when `reason` missing |
| RES-7 | `extensionRoutes.js:8` (mount `:819`) | `authMiddlewareNeutral` | `extensionController.requestExtension` | reads `newReturnDate, newReturnTime, reason` — match |
| RES-8 | `reservationRoutes.js:75` | `clientAuth` | `downloadReservationVoucherPdf` | 409 when no voucher |
| RES-9 | `reservationRoutes.js:68` | `authMiddlewareNeutral` | `getClientReservations` | DEAD caller |
| PAY-1/3 | `paymentRoutes.js:11` (mount `:670`) | — | `paymentController.getConfig` | public; a 401 is impossible, so axiosInstance never logs out here |
| PAY-2 | `paymentRoutes.js:35` | — | `finalize` | public |
| PAY-4 | `paymentRoutes.js:14` | — | `createIntent` | **F-11** unauthenticated |
| CPN-1 | `couponRoutes.js:9` (mount `:752`) | — | `checkCoupon` | 400 empty code / limit reached, 404 not found/expired |
| CFG-1/2 | `configRoutes.js:13` (mount `:756`) | — | `configController.getClientConfig` | returns `longStayDiscounts` (unread by web), `activitiesEnabled`, `popularDestinations` |
| FX-1 | `currencyRoutes.js:14` (mount `:831`) | — | `currencyController.getRatesHandler` | `{base, rates{EUR,USD}, margin, updatedAt, source}` |
| STA-1 | `clientStatsRoutes.js:6` (mount `:801`, after `/api/stats` `:795` which has no shadowing route) | `clientAuth` | `statsController.getClientDashboard` | — |
| STA-2…5 | `clientStatsRoutes.js:7` | `clientAuth` | `statsController.getClientReservations` | merges vehicle + activity reservations; hides `clientHiddenAt` carts |
| ACT-1 | `activityRoutes.js:37` (mount `:722`) | gate | `listPublicActivities` | reads `city, categoryId, language` |
| ACT-2 | `activityRoutes.js:40` | gate | `getPublicActivityByPublicId` | — |
| ACT-3/5 | `activityRoutes.js:41` | gate | `getPublicActivity` | — |
| ACT-4 | `activityRoutes.js:44` | gate, `clientAuth` **only if** `body.eligibilityGrantId` | `quoteActivity` (`:510`) | statuses 404/400/409/422; also returns `totalMinor, platformFeeMinor, agencyRevenueMinor, snapshot` (unread) |
| ACT-6 | `activitySlotRoutes.js:8` (mount `:724`) | gate | `listPublicSlots` | supports `optionId, from, to` (front sends none) |
| ACT-7 | `activityReservationRoutes.js:13` (mount `:726`) | gate, `clientAuth` | `createActivityReservation` | response `{reservation, payment}` (not `data`); 400/404/409/422/503/502 |
| ACT-8 | `activityReservationRoutes.js:85` | `clientAuth` (**no gate**) | `activityEligibilityController.get` | 404 not owner |
| ACT-9 | `activityReservationRoutes.js:84` | gate, `clientAuth` | `request` | 422, 429 (>10 pending) |
| ACT-10 | `activityReservationRoutes.js:32` | `clientAuth` | `getClientActivityReservation` | — |
| ACT-11/12 | `activityReservationRoutes.js:37` | `clientAuth` | `downloadActivityVoucherPdf` | 409 when no voucher |
| ACT-13 | `activityReservationRoutes.js:19` | `clientAuth` | `cancelActivityReservation` | returns `{reservation, refund}` (unread) |
| ACT-14 | `activityReservationRoutes.js:42` | `clientAuth` | `rateActivityReservation` | 409 already rated / too early |
| ACT-15 | `activityReservationRoutes.js:90` | `clientAuth` | `providerTicketsController.resend` | 409, 429 (<60 s), 502 |
| ACT-16 | `crossSellRoutes.js:8` (mount `:728`) | gate | `crossSellController.activitiesForTrip` | — |
| CHT-1…9 | `conversationRoutes.js:10,12,16,20,23,26,27,28` (mount `:782`) | `authenticate` | `conversationController` / `messageController` / `chatbotController` | `/my` 400 on bad `channel`, 403 for non-clients; send 429 throttle |
| CNT-1/2 | `blogRoutes.js:13,16` — **not mounted** (`app.js:701` commented) | — | — | **F-05** |
| CNT-3 | `newsletterRoutes.js:6` (mount `:792`) | — | `newsletterController.addEmail` | 400 `{error}` |
| CNT-4 | `contactRoutes.js:5` (mount `:696`) | — | `contactController.sendEmail` | requires `name, email, subject, message` (400) |

**Fields the front sends that the backend ignores:** reset `token` (F-01); `delivery` on available-cars, `vehicleTypes` on `/client/cars`, `category`+`vehicleTypes` on `/category/:slug` (F-06); `deliveryFee` on POST reservations (F-08); headers `X-Meta-*` (F-07); `withCredentials` on Google (cookie unused).

**Fields the backend requires that the front does not send:** reset `code` (F-01); quote `Authorization` for guests (F-02); agency-by-name staff token (F-03); rating `comment` on the vehicle page form (front does not validate it, F-22).

**Other notes kept for the RV hooks (do not "fix"):**
- F-20 wishlist duplicate add → 400 swallowed.
- F-22 vehicle page rating form: empty comment → 400 → `alert`.
- F-23 activity quote switches client (and logout-on-401 behaviour) when a grant is present.
- F-25 sign-up = register + login (two POSTs).
- F-26 header partner status = bare axios + hand header (no logout); profile partner status = axiosInstance (logout on 401).
- F-27 GET eligibility is not gated, POST is.

---

## §3 Socket.IO (all in frozen files)

**Server** (`CarRent-back/app.js:162-325`): one namespace at `${BASE}/socket.io/`. `io.use` reads `socket.handshake.auth.token`; a valid client JWT sets `socket.data.userId/userModel='client'`; an invalid/missing token is **accepted unauthenticated**. `register` ignores its argument and joins the JWT identity's personal room. `chat:join` checks `canAccessConversation` and answers `chat:join_denied {conversationId, reason}` (`unauthenticated|forbidden|error`) — **no client listens for it**. Rooms: personal `<clientId>`, `conv:<id>`.

| file:line | kind | event | payload | notes |
|---|---|---|---|---|
| `contexts/ChatInboxContext.tsx:179` | connect | `io(BASE_URL, {auth:{token: localStorage.jwt_token}, transports:['websocket','polling']})` | — | only when `isAuthenticated`; recreated when `isAuthenticated`/`refresh` changes; default socket.io reconnect (infinite, backoff); token read once at connect (not refreshed on reconnect) |
| `ChatInboxContext.tsx:192` | on | `connect` | — | emits `register` (no arg) and re-`chat:join`s every remembered room (reconnect = new socket id = lost rooms) |
| `ChatInboxContext.tsx:196` | emit | `register` | none | |
| `ChatInboxContext.tsx:198,273` | emit | `chat:join` | `{conversationId}` | on connect for joined rooms; once per new conversation in the list |
| `ChatInboxContext.tsx:203` | on | `chat:new_message` | `{message: Message, conversationId}` | updates `lastMessage`; unread +1 unless own (`senderModel==='client'`) or being read; system messages don't pop the bubble |
| `ChatInboxContext.tsx:244` | on | `chat:new_conversation` | (ignored) | → `refresh()` (CHT-3) |
| `ChatInboxContext.tsx:246` | on | `chat:conversation_updated` | `{conversation}` | merges into a known row |
| `ChatInboxContext.tsx:258` | off | `removeAllListeners()` + `disconnect()` | — | cleanup on logout/unmount |
| `hooks/useClientChat.ts:32` | connect | `io(BASE_URL, {auth:{token}, transports:['websocket','polling']})` | — | **second socket**, when `isAuthenticated` arg is true: ChatBubble passes `isReachable`; `usermessages.tsx:193` passes `isAuthenticated` |
| `useClientChat.ts:39` | on | `connect` | — | emits `register(client.clientId)` **only if `localStorage.user` exists** — that key is never written (session is `auth_client`), so in practice not emitted (F-14); re-joins the current conversation |
| `useClientChat.ts:44` | emit | `register` | `clientId` (string) | server ignores the argument |
| `useClientChat.ts:52,96` | emit | `chat:join` | `{conversationId}` | on connect + on `loadConversation` |
| `useClientChat.ts:56` | on | `chat:new_message` | `{message, conversationId}` | append if new `_id` (no conversation filter) |
| `useClientChat.ts:63` | on | `chat:message_updated` | `{message, conversationId}` | replace by `_id` (bot buttons) |
| `useClientChat.ts:67` | on | `chat:typing` | `{conversationId, userId, userModel, isTyping}` | typing map |
| `useClientChat.ts:80` | on | `chat:conversation_updated` | `{conversation}` | merge if same id |
| `useClientChat.ts:209` | emit | `chat:typing_start` | `{conversationId}` | first keystroke; auto-stop after 2 s |
| `useClientChat.ts:224` | emit | `chat:typing_stop` | `{conversationId}` | |
| `useClientChat.ts:85` | off | `disconnect()` | — | cleanup |
| `hooks/useAgencyThread.ts:53-54` | on | `chat:new_message`, `chat:conversation_updated` | as above (filtered on the current id) | rides the **ChatInboxContext socket** (injected) |
| `useAgencyThread.ts:59-60` | off | same two, own handlers only | — | |
| `useAgencyThread.ts:81` | emit | `chat:join` | `{conversationId}` | idempotent re-join on thread open |

Server events no storefront code listens to: `chat:join_denied`, `chat:message_read`, `chat:unread_count`. Not emitted by the storefront: `chat:leave`, `join_admin_notifications`.

**For mocking:** the socket is at `/socket.io/` on the API host, **not under `/api/`**. `defaults.ts`'s `/^\/api\/socket\.io\//` therefore never matches; Socket.IO polling falls through to the "third-party → abort" branch of `installApiMock` (if the API host differs from the app origin) — fine for non-chat journeys. J31 needs `page.routeWebSocket` or a polling handler on `**/socket.io/**`.

---

## §4 Fixture catalogue

Files: `docs/route-vive/audit/fixtures/<domain>/<name>.json` (180 files, FAKE DATA ONLY: `client@example.test`, `+212600000000`, `Agence Test`, ObjectId-shaped fake ids, `pk_test_placeholder`, `pi_test_fixture_0001[_secret_fixture]`). Each file is the **response body**; the HTTP status is the numeric part of the name when present (`create.503-rate-unavailable` → 503, `login.401-invalid` → 401), else 200 (201 for `*.201*`). `rv-test-engineer` moves them to `e2e/fixtures/api/` (names already match `05-templates/e2e/fixtures/defaults.ts`: `config/platform.full`, `currency/rates`, `vehicles/categories`, `payments/config`, `auth/partner-status.none`, `chat/my.empty`, `reservations/quote.full`).

`__FAKE_JWT__` in `auth/login.200`, `auth/register.201`, `auth/google.200` must be replaced at runtime by `fakeJwt()` from `e2e/fixtures/auth.ts` (AuthContext checks `exp` on reload; a non-JWT string would log the user out). Client id `64b000000000000000000001` = `FAKE_CLIENT._id`.

Dates assume a test clock **before 2027-01-10** (recommended `page.clock` at `2026-11-01T10:00:00+01:00`): upcoming reservation 2027-01-10→17, resumable cart 2027-01-20, past cart 2026-09-01, completed 2026-08-01→05, activity slot 2027-01-15 16:00.

### 4.1 By endpoint

| endpoint ids | fixtures |
|---|---|
| AUTH-1 | `auth/login.200`, `login.401-invalid`, `login.404-not-found`, `login.400-google-account` |
| AUTH-2 | `auth/register.201`, `register.409-email-exists` |
| AUTH-3 | `auth/google.200`, `google.401` |
| AUTH-4/5 | `auth/me.200` |
| AUTH-6 | `auth/forgot-password.200`, `forgot-password.404` |
| AUTH-7 | `auth/reset-password.404` (production reality, F-01), `reset-password.200` (only if a test bypasses F-01) |
| AUTH-8/9 | `auth/profile-update.200`, `profile-update.400-dob` |
| AUTH-10 | `auth/marketing-consent.200` |
| AUTH-11/12 | `auth/partner-status.none`, `partner-status.approved` |
| VEH-1 | `vehicles/cars-by-city`, `cars-by-city.empty` |
| VEH-2 | `vehicles/bikes`, `bikes.empty` |
| VEH-3/4 | `vehicles/categories` |
| VEH-5/18 | `vehicles/available-cars`, `available-cars.empty`, `available-cars.400-city` |
| VEH-6 | `vehicles/bikes-available`, `bikes-available.empty` |
| VEH-7 | `vehicles/category-cars` |
| VEH-8 | `vehicles/cars` (totalPages 2), `cars.page2`, `cars.empty` |
| VEH-9 | `vehicles/bikes.paged` |
| VEH-10/12 | `vehicles/car`, `car.2`, `car.min5` (vehicle min 5), `car.404` |
| VEH-11/13 | `vehicles/bike` (tiers 1/3/7 days), `bike.404` |
| VEH-14 | `vehicles/seasonal-pricing.none`, `seasonal-pricing.active` (1 active + 1 inactive interval, commissionPct 15) |
| VEH-15/17 | `vehicles/check-availability.available`, `check-availability.unavailable` |
| VEH-16 | `vehicles/bike-check-availability.available` |
| VEH-19 | `vehicles/vehicles-cross-sell` |
| AGY-1 | `agencies/agency-public` (prod projection), `agency-public.long-stay` (hypothetical — production never returns it, F-04) |
| AGY-2 | `agencies/agency-rules-public` (bool, km object, free text), `agency-rules-public.empty` |
| AGY-3 | `agencies/agency.delivery` (150 MAD), `agency.no-delivery` |
| AGY-4 | `agencies/cancellation-policies` |
| AGY-5 | `agencies/agency-by-name.401` (prod reality), `agency-by-name` (hypothetical) |
| AGY-6 | `agencies/agency-cars` |
| AGY-7 | `agencies/agency-request.201`, `agency-request.409` |
| RAT-1 | `ratings/car-ratings`, `car-ratings.empty` |
| RAT-2 | `ratings/average-ratings`, `average-ratings.empty` |
| RAT-3/4 | `ratings/create.201`, `create.400` |
| RAT-5/6/7 | `ratings/client-ratings`, `client-ratings.empty` |
| RAT-8 | `ratings/delete.200` |
| WL-1…10 | `wishlist/list`, `list.empty`, `add.200`, `add.400-already`, `remove.200` |
| WL-11…16 | `activities/wishlist`, `wishlist.empty`, `wishlist-add.200`, `wishlist-remove.200` |
| RES-1 | `reservations/quote.full`, `quote.commission_only` (same shape: the endpoint is mode-agnostic; platformFee 315 / total 2100), `quote.delivery`, `quote.400-min-days`, `errors/401.auth-middleware` (guest, F-02) |
| RES-2 | `reservations/create.201-payment` (MAD, `clientSecret`), `create.201-payment-eur`, `create.201-commission_only` (charge 315, `chargedPortionMad` 315 → on-site 1785), `create.201-zero-fee`, `create.503-rate-unavailable`, `create.502-intent-failed`, `create.400-min-days`, `create.409-unavailable`, `create.409-agency-not-bookable` |
| RES-3 | `reservations/abandon-payment.200` |
| RES-4 | `reservations/resume-payment.200`, `.200-zero-fee`, `.400-expired-dates`, `.400-not-resumable`, `.409-already-paid`, `.410-expired-cart`, `.503-rate-unavailable` |
| RES-5 | `reservations/hide.200` |
| RES-6 | `reservations/client-cancel.200-refund`, `.200-released`, `.200-no-online`, `.400-reason` |
| RES-7 | `reservations/request-extension.200`, `request-extension.409` |
| RES-8, ACT-11/12 | success = binary: `{status:200, contentType:'application/pdf', body: Buffer.from('%PDF-1.4\n%fake\n')}` (no JSON file); errors `reservations/voucher-pdf.409` |
| RES-9 | `reservations/client-list.legacy` |
| PAY-1 | `payments/config`, `payments/config.unconfigured` |
| PAY-2 | `payments/finalize.200` |
| CPN-1 | `coupons/check.valid-10` (code `TEST10`, 10 %), `check.invalid-404`, `check.limit-400` |
| CFG-1/2 | `config/platform.full` (full, minRentalDays 1, longStay {enabled:true, weeklyPct:10, monthlyPct:20}), `platform.min3` (minRentalDays 3 + same longStay), `platform.commission_only`, `platform.activities-off` |
| FX-1 | `currency/rates` (EUR 0.0925, USD 0.1), `rates.unavailable` (nulls → MAD fallback) |
| STA-1 | `stats/client-dashboard` |
| STA-2…5 | `stats/client-reservations` (6 rows: bike broadcast, resumable cart, confirmed car with voucher, confirmed activity with voucher, past abandoned cart, completed car), `client-reservations.empty`, `client-reservations.completed-only` |
| ACT-1 | `activities/list`, `list.empty` |
| ACT-2/3/5 | `activities/detail` (2 options; `OPT_ELIG` has `eligibilityPolicy.enabled`), `detail.404` |
| ACT-4 | `activities/quote` (800 MAD, bookable), `quote.cutoff` (bookable false), `quote.with-grant` (1 free adult, 400), `quote.422`, `quote.409-no-rate` |
| ACT-6 | `activities/slots`, `slots.empty` |
| ACT-7 | `activities/reservation-create.201`, `.201-zero-fee`, `.503`, `.409-slot` |
| ACT-8/9 | `activities/eligibility.pending`, `eligibility.approved` (granted), `eligibility.used`, `eligibility.422`, `eligibility.404` |
| ACT-10 | `activities/reservation`, `reservation.provider-tickets`, `reservation.404` |
| ACT-13 | `activities/cancel.200`, `cancel.409` |
| ACT-14 | `activities/rating.200`, `rating.409` |
| ACT-15 | `activities/provider-tickets-resend.200`, `.429` |
| ACT-16 | `activities/cross-sell`, `cross-sell.empty` |
| ACT-17 | `activities/categories` |
| CHT-1 | `chat/create.200` |
| CHT-2/3 | `chat/my.empty`, `my.support`, `my.all` (support + agency with 1 unread) |
| CHT-4 | `chat/conversation.support`, `conversation.agency` (`canWrite:true`), `conversation.agency-closed` |
| CHT-5 | `chat/messages.support` (bot buttons), `messages.agency`, `messages.empty` |
| CHT-6/7/8/9 | `chat/send-message.200`, `read.200`, `bot-response.200`, `rate.200`, `rate.400-already` |
| CNT-1/2 | production = `{status:404, contentType:'text/html', body:'<pre>Cannot GET /api/blogs</pre>'}` (F-05); `content/blogs.hypothetical`, `blog-detail.hypothetical` only for a revived blog |
| CNT-3 | `content/newsletter-add.201`, `newsletter-add.400-exists` |
| CNT-4 | `content/send-email.200`, `send-email.400` |
| any 401 | `errors/401.client-auth` (`clientAuth`/`authenticate`), `401.client-auth-missing`, `401.auth-middleware` (`{error}` shape: wishlist, quote, extension), `401.staff-verify-token` |
| other | `errors/404.activities-gate`, `errors/500` |
| IMG-1…3 (`/api/uploads/**`, `/api/<stored path>`) | serve a 1×1 PNG: `{status:200, contentType:'image/png', body:<1×1 PNG buffer>}` — **must be registered as a default**, or every page with an image fails with 599 |

### 4.2 Required scenarios (from the agent definition)

| scenario | fixture(s) |
|---|---|
| availability available / unavailable | `vehicles/check-availability.available` / `.unavailable` (+ `bike-check-availability.available`) |
| quote `full` / `commission_only` | `reservations/quote.full` / `quote.commission_only` with `config/platform.full` / `platform.commission_only` |
| platform config long-stay {enabled:true, weeklyPct:10, monthlyPct:20} + minRentalDays 3 | `config/platform.min3` (web reads only `minRentalDays` and `onlinePaymentMode`; long stay on the web comes from AGY-1 → `agencies/agency-public.long-stay`, which production never sends — F-04) |
| coupon valid 10 % / invalid | `coupons/check.valid-10` / `check.invalid-404` |
| reservation POST with `payment` (normal `clientSecret`, `zeroFee`) | `reservations/create.201-payment`, `create.201-zero-fee` (+ `create.201-commission_only`, `create.201-payment-eur`) |
| reservation POST 503 | `reservations/create.503-rate-unavailable` |
| a 401 | `errors/401.client-auth`, `errors/401.auth-middleware` |
| activity quote, slots, eligibility pending + granted | `activities/quote`, `activities/slots`, `activities/eligibility.pending`, `eligibility.approved` |

### 4.3 By journey (J01–J45)

"G" = global defaults (`config/platform.full`, `currency/rates`, `vehicles/categories`, `payments/config`, `auth/partner-status.none`, `chat/my.empty`, `reservations/quote.full`, image PNG). "A" = authenticated extras: `stats/client-reservations.empty` (ChatBubble STA-4), `chat/my.empty` for both channels, `wishlist/list.empty`.

| J | fixtures beyond G (A when signed in) |
|---|---|
| J01 | `vehicles/cars-by-city`, `bikes`, `available-cars`, `bikes-available` |
| J02 | `vehicles/category-cars`, `cars`, `cars.page2`, `cars.empty`, `bikes.paged`, `available-cars.empty` |
| J03 | A; `wishlist/list`, `add.200`, `remove.200`; `vehicles/cars-by-city`, `cars`, `car`, `agencies/agency-public`, `agency-rules-public`, `ratings/*`, `vehicles/seasonal-pricing.none` |
| J04 | `vehicles/car`, `agencies/agency-public`, `agency-rules-public`, `vehicles/seasonal-pricing.none`, `ratings/car-ratings`, `average-ratings`, `vehicles/check-availability.available`, `agencies/agency.delivery`; PR cases: `car.min5`, `seasonal-pricing.active`, `agency-public.long-stay` (hypothetical) |
| J05 | J04 set with `check-availability.unavailable` + `vehicles/available-cars` |
| J06 | `config/platform.min3`, `vehicles/car.min5` |
| J07 | `vehicles/car.404`, `bike`, `bike-check-availability.available` |
| J08 | `vehicles/seasonal-pricing.active` |
| J09 | A; J04 set → `agencies/agency.delivery`, `reservations/create.201-payment`, `payments/config` |
| J10 | AuthGate: `auth/register.201` → `auth/login.200`; then J09 set; guest checkout: no token (quote never called in `full`) |
| J11 | A; `config/platform.commission_only`, `reservations/quote.commission_only` (delay to see «calcul…»), `create.201-commission_only` |
| J12 | A; `agencies/agency.delivery`, `reservations/quote.delivery` (if commission_only) |
| J13 | A; `coupons/check.valid-10`, `check.invalid-404` |
| J14 | A; `reservations/create.201-payment` ×2, `abandon-payment.200` |
| J15 | A; `reservations/create.201-zero-fee` |
| J16 | A; `currency/rates`, `reservations/create.503-rate-unavailable` |
| J17 | A; none (client-side validation, no request) |
| J18 | stored token with past `exp` (no API call before redirect); then `auth/login.200` |
| J19 | A; `reservations/create.201-payment` |
| J20 | A; none (state only) |
| J21 | `auth/login.200`, `login.401-invalid`, `login.404-not-found` |
| J22 | `auth/register.201`, `auth/login.200`, `auth/marketing-consent.200`, `auth/me.200`, home set |
| J23 | `auth/google.200`, `google.401` (Google script is third-party: blocked, journey injects the credential callback) |
| J24 | `auth/forgot-password.200`, `auth/reset-password.404` (legacy reality, F-01) |
| J25 | A; home set |
| J26 | A; `stats/client-reservations`, `ratings/client-ratings` |
| J27 | A; `stats/client-reservations`, `reservations/resume-payment.200`, `.400-expired-dates`, `.409-already-paid`, `.503-rate-unavailable`, `payments/config` |
| J28 | A; `reservations/client-cancel.200-refund`, `.200-released`, `activities/cancel.200` |
| J29 | A; `reservations/request-extension.200`, `hide.200`, voucher PDF body, `ratings/create.201`, `activities/rating.200` |
| J30 | A; `auth/me.200`, `stats/client-dashboard`, `stats/client-reservations`, `auth/partner-status.approved`, `wishlist/list`, `auth/profile-update.200`, `auth/marketing-consent.200` |
| J31 | A; `chat/my.all`, `my.support`, `conversation.agency`, `messages.support`, `messages.agency`, `send-message.200`, `read.200`, `bot-response.200`, `rate.200`, `create.200`; socket mock |
| J32 | A; `wishlist/list`, `activities/wishlist`, `wishlist/remove.200`, `activities/wishlist-remove.200` |
| J33 | A; `agencies/agency-request.201`, `.409` |
| J34 | `content/newsletter-add.201`, `.400-exists` |
| J35 | `activities/list`, `list.empty`, `vehicles/vehicles-cross-sell`, (`activities/categories` only with categories visible) |
| J36 | `activities/detail`, `activities/quote`, `activities/cross-sell`, `vehicles/vehicles-cross-sell`, `activities/wishlist.empty` |
| J37 | A; `activities/detail`, `slots`, `quote` (delayed → null then value), `eligibility.pending`, `eligibility.approved`, `quote.with-grant`, `reservation-create.201`, `payments/config` |
| J38 | A; `activities/reservation`, `reservation.provider-tickets`, `provider-tickets-resend.200`, voucher PDF body, `activities/cross-sell`, `vehicles/vehicles-cross-sell` |
| J39 | Jest (no HTTP fixtures; `errors/404.activities-gate` if a test needs the backend gate) |
| J40 | `currency/rates`, `rates.unavailable`; vehicle + checkout sets |
| J41 | home + vehicle sets |
| J42 | `content/*` (blog: the 404 HTML body), agency: `agencies/agency-by-name.401` |
| J43 | home set (popups are storage-driven) |
| J44 | union of every page set above (head tags only) |
| J45 | G only |

---

## §5 Normalization notes (API-R6, parity recorder)

| volatile value | source | mask |
|---|---|---|
| `X-Meta-Event-Id` header value | `crypto.randomUUID()` / random base36 (`booking-detail.tsx:1276`) | header compared present/absent only; value → `<eventId>`; the same id is the 3rd arg of `fbq('track','Purchase',…, {eventID})` → mask in `pixel` too |
| `X-Meta-FBP`, `X-Meta-FBC` | cookies `_fbp`/`_fbc` (Meta script blocked → usually `""`) | present/absent |
| Agency-lead `eventId` | `crypto.randomUUID()` or `Date.now()` (`bacamepartner.tsx:212`) | `<eventId>` in pixel |
| `Authorization` | `Bearer <jwt>` | present/absent (`auth` flag) |
| multipart boundary | browser | stripped by `normalizeBody` |
| `startDate`/`returnDate` in query/body | derived from the test clock + UI picks; `formatDateLocal` (local) vs `toISOString` (UTC: VEH-17, RES-7, ACT default date) | keep literal under a frozen clock + fixed TZ (`Africa/Casablanca`); otherwise UTC-sliced dates shift by a day |
| `pickupTime`/`returnTime` defaults | `getDefaultTime()` (clock-dependent) | frozen clock |
| `payloadKey` | in-memory only, never sent | — |
| quote debounce (ACT-4, 250 ms) and `useCompletedReservationCheck` (2 s) | timers | use `page.clock`; count requests after settling |
| reservation / PI ids | fixtures | stable (fixtures are fixed) |
| `localStorage["activity-eligibility:<JSON key>"]` | selection key = JSON of `[activityId, optionId, enabled, date, participantCount]` | stable under a frozen clock |
| `sessionStorage` `cardnd:lsHint:<id>`, `rating_modal_shown_<clientId>`, `marketing_modal_shown` | page logic | storage part of the golden; ids are fixture ids |
| request counts | React **StrictMode** (`src/index.tsx:31`) double-invokes effects in dev: effects without AbortController/`cancelled` guards (RAT-1/2, AGY-*, VEH-10…14, STA-*, WL-*) fire twice in dev builds | record goldens and RV runs on the same server mode; never compare dev against a production build |
| `/socket.io/` traffic | not under `/api/` | excluded from `reads`/`writes` |
| image GETs (`/api/uploads/**`, `/api/<stored path>`) | `<img>` | exclude from `reads` (filter `content-type: image/*` or path prefix) — they depend on layout/lazy-loading, not on logic |

---

## Gaps and requests

- **Request to `rv-test-engineer`:** register a default handler for image paths under `/api` (IMG-1…3) and drop the dead `/^\/api\/socket\.io\//` default (§3); add `GET /api/stats/client/reservations` and `GET /api/conversations/my` to the signed-in defaults (ChatBubble + ChatInboxContext fire on every page); replace `__FAKE_JWT__` with `fakeJwt()`.
- **For DECISIONS.md (owner):** F-01, F-02, F-03, F-04, F-05 are live production defects outside this initiative's scope (API-R1 freezes them; the RV must reproduce them until the owner decides). F-11 (unauthenticated create-intent) and F-12 (`postbuild` calls production) are operational risks.
- Not verified at runtime (by rule): exact production bodies of 5xx errors, Stripe behaviour, `refund.*` reason strings (fixtures use plausible values from the controller code).
