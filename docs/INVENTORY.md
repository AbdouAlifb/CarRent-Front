# Use-case inventory: legacy site → CarRent-Web

Written 2026-11-01. This file is the work list for the next build wave and the owner's sign-off sheet.

**Sources.** The legacy site is `CarRent-Front` at `ff332dd`, read through the audit in `docs/legacy-audit/`:
`LOGIC.md` (rule IDs, findings F1–F18, D-register, hidden rules H1–H20), `API.md` (endpoint IDs `API-*`, findings `F-01`…`F-27`),
`STORAGE.md` (keys `L1`–`L10`, `S1`–`S4`, cookies `C1`–`C2`) and `ROUTES.md` (routes, chrome §4, SEO §5).
A "Legacy source" cell is the `file:line` the audit gives (legacy repo paths). Paths starting with `back/` are in the backend
(`/home/claude/backend`, read-only). "New app" cells are paths in this repo at `b07b3c2`, checked with grep and Read.
Wherever a fact could not be verified, the row says so.

**Wiring in progress (uncommitted, seen 2026-11-01).** While this file was being written, the working tree gained
`src/services/http/` (`client.ts`, `session.ts`, `mappers/`), `src/lib/pricing/` (a port of the server pricing with
`pricing.parity.test.ts`), and changes to `services/storage.ts`, `services/api.ts`, `services/domain.ts` and `BookingCard.tsx`.
Statuses below are those of `b07b3c2` and were not re-graded against this unreviewed work. It already moves these rows:
L1/L2 (`readRaw`/`writeRaw`/`removeRaw` in `storage.ts`), P2 (`lib/pricing`, `Quote.isEstimate`), AV-01 (times in
`availability`), AU-08 (`readSession`/`writeSession` for the account id between forgot and reset), PR-07 (`tierFromDays`),
AV-03 (`PlatformConfig.minRentalDays`), PAY-07/F7 (`ApiErrorDetails.reservationId`) and P13 (`profile.update`).
**One conflict:** the new `CancelReason` defaults to `other` because "the trips page does not ask yet". TR-03 and
Decision 16 require the client to pick the reason, so P5 must replace that default.

---

## 1. Summary

### 1.1 Rows per status (section 3)

| Status | Rows | Meaning in one line |
|---|---:|---|
| `DONE` | 30 | Already behaves this way |
| `WIRE` | 54 | UI exists; needs the real API mapping in `services/http` |
| `BUILD` | 78 | Missing; goes into a package in §4 |
| `SERVER` | 13 | The backend enforces it; the front only shows the result |
| `DROP` | 35 | Not carried over (legacy bug, dead code, superseded, noise) |
| `DECIDED` | 25 | A product choice; default recorded in §5 (38 decisions in all) |
| **Total** | **235** | Appendix B cross-references the D-register, H1–H20, S1–S4 and the API findings |

### 1.2 Top risks

1. **Signed-in users would be logged out at the switch.** The new app stores everything under a `cardnd.` prefix as JSON (`src/services/storage.ts:5-21`) and reads neither `jwt_token` (raw string) nor `auth_client` (JSON). The http layer must read and write these two keys exactly as the legacy site does (L1, L2).
2. **Wrong currency statement on the money screen.** `PaymentSection.tsx:122-126` and `ExperienceCheckoutPage.tsx:309-312` say "le débit est effectué en MAD". The server charges in the presentment currency that the front sends (`back/controllers/reservationController.js:900-1035` `converted`, CUR-01). This copy must be fixed before launch (Decision 9).
3. **`paymentMethod` must be sent.** The server defaults a missing or unknown `paymentMethod` to `cash_on_delivery` (`back/controllers/reservationController.js:487-489`). The http mapping must always send `online_payment` (PAY-01).
4. **Experience booking cannot complete yet.** The server requires `activitySlotId` (`back/controllers/activityReservationController.js:93`), a waiver when required, valid pickups and booking answers. The new domain has no slots, start times, infants, pickup, questions, waiver or eligibility (package P6).
5. **Guest «Estimation» can differ from the charge.** Campaign intervals and matrix year overrides are server-only. `GET /api/client/cars/:id` only exposes today's campaign price (`back/controllers/carController.js:521-560`). Mitigation: the estimate is labelled, and the server quote is shown after the required sign-in (Decisions 2 and 3).
6. **Indexed URLs.** The new results page only knows hard-coded French categories (`resultsParams.ts:4-7`) and `type=car|moto` (`paths.ts:78`). Sitemap URLs (`/listings/listing-grid/economy|standard|luxury|suv-44`, `?type=bikes`) must keep resolving (P15). The new app also has no head tags, sitemap or robots.txt (P10).
7. **Password reset needs `clientId`.** The reset endpoint reads `{clientId, code, password}` (`back/controllers/clientauthController.js:1065-1088`). The new reset page sends only the code (`ResetPasswordPage.tsx:27,33-34`). Without carrying `clientId` from the forgot-password response, every reset fails, as in legacy F-01.
8. **Partner leads would fail validation.** `agencyType` only accepts `cars|bikes|both` (`back/models/agencyRequest.js:47-51`). The new form sends `cars|motos|activities` (`PartnerForm.tsx:29`).
9. **Placeholders that look like working features.** Contact form (`ContactForm.tsx:25,51`), profile edit (`EditProfileSheet.tsx:37`), «Prolonger» (`TripCard.tsx:90`), the Stripe block (`PaymentSection.tsx:85-93`) and the legal pages (`content/data/legal.ts:1-4`) all confirm actions that do nothing. None may ship as is (Appendix C).
10. **Coupon amount before payment.** `POST /api/reservations/quote` has no coupon input. The exact discounted amount is only known from the payment intent (Decision 7; the backend is asked to add `couponCode` to the quote).

---

## 2. Status legend

| Status | Meaning |
|---|---|
| `DONE` | The new app already behaves this way (file reference given). |
| `WIRE` | The UI exists. Only the real API mapping in `services/http` is missing. An `Api`/domain signature change is noted when needed (Appendix A). |
| `BUILD` | Missing in the new app: UI and/or logic to add. Each BUILD row belongs to a package in §4. |
| `SERVER` | The backend enforces it; the front only displays the result. The endpoint is named. |
| `DROP` | Legacy behaviour we intentionally do not carry over (legacy bug, dead code, superseded, UI noise). The reason is given. |
| `DECIDED` | A product choice was made. The default and its reason are in §5. |

---

## 3. Inventory by domain

### 3.1 Search, home and results

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| AV-05, F15 | Search submit: city required, optional dates and times, advanced options, navigate to results; no min-days check | `searchNav.tsx:316-348` | `src/features/vehicles/search/VehicleSearchSheet.tsx:40,126-134,158,167-187`; `src/app/paths.ts:51-63` | DONE | City is picked from the city list; dates and times are always set (defaults); min-days stays on the vehicle page and the server (F15). Advanced options: Decision 32. |
| API-VEH-1, API-VEH-2 | Home rows: cars grouped by city (`cars-by-city`, price asc) and all bikes (errors swallowed) | `home-one.tsx:321,329` | `HomePage.tsx:16`; `queries/index.ts:22-23,83-84` | WIRE | `featured(city)` and `cities.vehicles(kind)` from `citiesWithCars[]` and `{bikes,total}`. A bikes error gives an empty list. |
| API-VEH-3, API-VEH-4 | Category list, filtered by `type` (cars/bikes), on home and results | `home-one.tsx:330`; `listing-grid.tsx:368` | `CategoryTiles.tsx:49`; `resultsParams.ts:4-7` (hard-coded French labels) | WIRE | Categories come from `GET /api/categories` (name + slug). The hard-coded list goes. Tile count and «dès» price are aggregated from the VEH-1/VEH-2 data (display only). |
| API-VEH-5, API-VEH-6, F11, F-06 | City search: `available-cars` (filters, sort, page, dates) in parallel with `bikes/available` | `listing-grid.tsx:440-441`; `searchNav.tsx:333` | `ResultsPage.tsx:29`; `resultsParams.ts:40-67` | WIRE | One endpoint per tab (cars or motos). Send `freeDelivery=true`, the parameter the server reads (`back/controllers/carController.js:1047,1114-1115`), which fixes F11/F-06. Sort maps to `sortBy=pricePerDay\|deposit&order`. `blackout:true` gets its own empty state. |
| API-VEH-7 | Category path `/listings/listing-grid/:slug` → `GET /api/category/:slug` | `listing-grid.tsx:469` | `router.tsx:36`; `resultsParams.ts:22-38` | WIRE | Match the slug against server category slugs. The sitemap slugs `economy`, `standard`, `luxury`, `suv-44` must resolve (P15). |
| API-VEH-8, API-VEH-9 | No city: all cars, or all bikes with `?type=bikes`; 5-minute in-memory cache | `listing-grid.tsx:487,502` | `ResultsPage.tsx:29`; `App.tsx:173-177` (React Query) | WIRE | The new search always has a city. The no-city mode is only reached by old links (P15 alias `type=bikes` → moto). React Query replaces the cache. |
| ROUTES §3 results paging | Paging 10 per page in local state (`?page=` written, not read) | `listing-grid.tsx:924,948,986` | `ResultsPage.tsx` (one grid, no paging) | BUILD | Request `page`/`limit` and add «Voir plus» while `page < totalPages` (P15). Today only the first server page would show. |
| ROUTES §3 advanced filters | Seats, fuel, price range, transmission `Manual\|Automatic`, multi-category | `searchNav.tsx:109-143`; `listing-grid.tsx:510-517` | `resultsParams.ts:40-71` (category, transmission, free delivery, sort) | DECIDED | Decision 32: the validated filter set only. Old URL values for `transmission` are aliased in P15. |
| ROUTES §2 results cards | Card link appends the current query string | `CarCard.tsx:101`; `MotoCard.tsx:114` | `src/app/paths.ts:89` (`vehicleUrl(id, search)`) | DONE | The search travels in the URL. |

### 3.2 Availability and dates

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| AV-01, API-VEH-15, API-VEH-16 | Availability check before checkout: `GET /api/client/{cars\|bikes}/:id/check-availability`, local `yyyy-MM-dd`, pickup and return times | `listingDetails.tsx:680-703,690` | `queries/index.ts:96-101` (`useAvailability`); `VehiclePage.tsx:81,90-93` | WIRE | The `Api.vehicles.availability` signature gains `pickupTime`, `returnTime` (Appendix A). The endpoint follows `Vehicle.kind`. `blackout:true` has its own message. The answer is the server's (`back/controllers/carController.js:1290-1395`). |
| AV-01b, API-VEH-17, F4 | Checkout edit modal: availability on the cars endpoint even for bikes, UTC dates, unhandled error | `booking-detail.tsx:436-458,2311-2325` | `CheckoutPage.tsx:184` («Modifier» → vehicle page) | DROP | No edit modal. «Modifier» returns to the vehicle page, which re-runs AV-01 and the quote. This removes F3a and F4. |
| AV-02 | Available → checkout. Not available → banner, `AvailableCarsModal` and a results link. Error → English notification modal | `listingDetails.tsx:705-805` | `VehiclePage.tsx:90-93` (toast); `BookingCard.tsx:114-118` (Alert) | BUILD | Alternatives sheet (API-VEH-18) with the same kind and a results link. Error message in French with a retry (D27). Only `available === true` counts (H20). P1. |
| API-VEH-18 | Alternatives: `GET /api/client/available-cars?city&dates&times` | `AvailableCarsModal.tsx:53` | `VehicleSections.tsx:169-188` (`useSimilarVehicles`, mock) | WIRE | Map `similar(id)` and the alternatives sheet to this endpoint (same city, dates and times). |
| AV-03 | Minimum stay = `max(platform minRentalDays, vehicle.minRentalDays)`: warning, Reserve disabled, modal for 0 nights | `platformConfigService.ts:27-69`; `listingDetails.tsx:392-415,664-674` | `domain.ts:142` (`Vehicle.minDays` exists but is unused) | BUILD | Show «Minimum N jours» and block Réserver when billable days < min. The server compares on billable days with the matrix value (D1g, `back/controllers/reservationController.js:178-189`). A server 400 with `minRentalDays` (quote or create) shows the same message. P1. |
| AV-04 | Reserve click opens a time-confirm modal (dates, times, nights, "+1 jour"). Guests go to AuthGate, signed-in users to `proceedReserve` | `listingDetails.tsx:316-327,628-649,3164-3356` | `BookingCard.tsx:101-112` (inline grace note); `VehiclePage.tsx:85-96` | BUILD | Time-confirm sheet with the server 2 h rule (`lib/rental.ts:8`), then sign-in (CK-03), then the availability check, then checkout. P1. |
| AV-06, API-VEH-10…13, F-10 | Car or bike is found by trying the cars endpoint, then bikes. The page fetches again (duplicate GETs). Not found shows English text | `ListingDetailsRouter.tsx:14-72`; `listingDetails.tsx:939-1043` | `VehiclePage.tsx:38-62` (French not-found and error states) | WIRE | `vehicles.get(id)`: cars, then bikes on 404, in one chain. This sets `kind` and removes the duplicate GETs (F-10). |
| AV-06b, F9 | Two `isBike` predicates (`engineCC !== undefined` for the endpoint, `Boolean(engineCC)` for pricing) | `listingDetails.tsx:688` vs `:462` | — | DECIDED | One source: `kind` = which endpoint answered (Decision 5). |
| AV-07 | A cart can be resumed while `UTC-day(start) >= UTC-day(now)` | `abandonedCart.ts:37-44` | `CartCard.tsx:19-22` (always offers «Reprendre») | BUILD | When the start day is before today (local), show «Dates passées» and only «Retirer». The server answers `EXPIRED_DATES` anyway. P5. |
| AV-08, H10 | Today's time options start at the next 30-minute slot; the list is empty after 23:31 | `listingDetails.tsx:1121-1138`; `booking-detail.tsx:1306-1323`; `searchNav.tsx:385-401` | `lib/rental.ts:25-36` (07:00–21:00, no filter for today) | BUILD | For a start day of today, disable past slots. If none is left, suggest tomorrow. P1. |
| AV-09 | Range calendar: min today, reversed picks swapped, the same day twice gives 0 nights | `listingDetails.tsx:2574-2603`; `searchNav.tsx:985-1004` | `BookingCard.tsx:36-44,81-99`; `VehicleSearchSheet.tsx:158` | DONE | A second pick on or before the first restarts the range. A 0-night range is impossible (the server rejects `returnDate <= startDate` anyway). |
| AV-10, PR-14 | Long-stay popup once per tab per vehicle (`cardnd:lsHint:<id>`), driven by the agency's long-stay config | `listingDetails.tsx:493-515` | `BookingCard.tsx:120-129` (meter); `ResultsPage.tsx:39,51` (`LongStayHint`) | DECIDED | Replaced by the always-visible meter and the results hint (Decision 11). The S2 key is dropped. |
| D1g (server min stay) | Effective minimum = `max(platform, matrix.minRentalDays ?? vehicle.minRentalDays)` on billable days; 400 with `minRentalDays` | `back/controllers/reservationController.js:178-189` | — | SERVER | `POST /api/reservations/quote` and `POST /api/reservations` enforce it. The front shows the returned message (AV-03). |
| ROUTES §3 blackout | Platform blackout: check-availability returns `available:false, blackout:true`; search returns no cars | `back/controllers/carController.js:1057-1063,1310-1317` | — | SERVER | The front shows a blackout message (AV-01, API-VEH-5 rows). |
| F3, D20 | UTC date shifts (`toISOString`) in the edit modal, the listing link, the extension date and the activity default date | `booking-detail.tsx:399-414,442-443`; `ExtendReservationModal.tsx:88`; `ActivityBookingCheckout.tsx:27,149`; `ActivityDetails.tsx:40` | `src/lib/clock.ts:60` (`format(d,'yyyy-MM-dd')`) | DONE | The only `toISOString` uses in `src/` are the ICS `DTSTAMP` (UTC by spec) and a React key. Phase-4 tests pin `TZ=Africa/Casablanca` plus one run in UTC (Decision 6). |

### 3.3 Vehicle pricing and quote

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| PR-01 | `computeRentalDays`: calendar days (min 1) + 1 when the return is ≥ 120 min after the pickup time | `core/utils/rentalDays.ts:21-39` ≡ `back/utiles/rentalDays.js:22-36` | `src/lib/rental.ts:8-23` | DONE | Labels only. One edge to align in the P2 port: a same-day range with a late return gives 2 on the server and 1 here (`max(1, 0+1)`). The UI cannot create a same-day range today. |
| PR-02, F12, D1a | Vehicle-page estimate adds a day after > 60 min (the checkout uses ≥ 120) | `listingDetails.tsx:645,712,716-723` | `lib/rental.ts:17` (≥ 120) | DROP | Legacy bug. The server 2 h rule applies everywhere (Decision 4). |
| PR-11 (overwrite) | The server ignores the posted `totalPrice` and recomputes it | LOGIC PR-11 (`back/…reservationController.js:531-535`) | — | SERVER | `POST /api/reservations` sets the amount of record. The front still posts the quote total for the record. |
| D1b, D1d | Long-stay tier picked on billable days, for cars and bikes | `back/controllers/reservationController.js:202-210,326-341` | `PriceLines.tsx` (quote discount line) | SERVER | Applied by `/quote` and the create call; the front shows the quote's discount line. |
| D1h | Delivery fee: matrix → agency → 0; 0 under free city delivery | `back/controllers/reservationController.js:92-102` | `TripSection.tsx:159-176` | SERVER | Read from the quote's `deliveryFee` (PR-09). |
| D6 | Coupon amount `round2(total / (1 + commission) × pct / 100)`; usage limit; client + partner ≤ 15 % | `back/controllers/reservationController.js:560-590` | — | SERVER | Computed only by `POST /api/reservations`; shown through the intent amount (Decision 7). |
| PR-03, F6, D1e | `ceil(pricePerDay)` per day (front) vs ceil of the total (server) | `listingDetails.tsx:435,713` | — | DROP | Legacy bug. Totals come from the server quote; the P2 estimate ceils the total like `splitReservationCommission`. |
| PR-04, F-04, D1c | Long-stay tiers 7/28 days from the agency document (`longStayDiscount(s)`), never present in production; bikes excluded | `listingDetails.tsx:422-432,477-485`; `back/controllers/agencyController.js:288` | `longStay.ts:193-217`; `domain.ts:21-22` (`PlatformConfig.longStay`) | WIRE | Use the platform `longStayDiscounts` from `GET /api/config/platform`, the server's source (`back/controllers/reservationController.js:206`), for cars and bikes. Hide the meter when `enabled === false` or both percentages are 0. |
| PR-05 | Pre-fill total and sidebar total computed in the front | `listingDetails.tsx:436-441,714,752-755` | `BookingCard.tsx:131-139`; `CheckoutSummary.tsx:36-41` (quote lines) | DECIDED | Signed-in users see the server quote; guests see the labelled «Estimation» (Decision 2). Nothing is carried in a draft. |
| PR-06, API-VEH-14, D1f | Day-by-day seasonal pricing from `GET /api/seasonal-pricing` plus the commission uplift | `listingDetails.tsx:726-750,963-983,1009-1028` | — | DROP | The server prices with campaign intervals, the matrix and the legacy price, not this endpoint (D1f). It is not called (Decision 12). S1 becomes moot. |
| PR-07 | Bike tier prices: highest `days ≤ nights`; display «per tier» | `listingDetails.tsx:462-475,752-753` | `domain.ts:87-88` (`tierPricePerDay`); `BookingCard.tsx:58-60` | WIRE | Map `pricingTiers` into a `tiers[]` list (Appendix A) and show «Dès N jours : X / jour». The total comes from the quote (the server picks the tier on billable days, `back/controllers/reservationController.js:109-162`). |
| PR-08 | The pre-fill object replaces the whole `ReservationContext` (personal fields lost) | `listingDetails.tsx:756-774` | `useUrlVehicleSearch.ts:230-257` (search in the URL) | DROP | No draft object. The checkout reads the vehicle id and search from the URL, the quote from the server and the driver from the session. |
| PR-09, API-AGY-3, F10, D19 | Delivery fee from `GET /api/agencies/:id`; the radio adds it to the stored total; address required | `booking-detail.tsx:212-248,564-571,1775-1862` | `TripSection.tsx:159-192`; `checkoutForm.ts:290-295` | WIRE | The fee comes from the quote (`rentalType=delivery` → `deliveryFee`; server: matrix → agency → 0, and 0 with free city delivery, `back/controllers/reservationController.js:92-102`). Replace the «Selon l'adresse» pill with the quoted fee. AGY-3 is only used by the P2 estimate. F10 cannot happen: nothing is folded into a stored total. |
| PR-10, API-CPN-1, F1, D18 | Coupon: `GET /api/coupons/check`, upper-case, front discount `base×pct/115` unrounded, compounding on retry (F1) | `booking-detail.tsx:561-585,608-668` | `PaymentSection.tsx:100-120` (free text field, sent with the booking) | BUILD | «Appliquer» calls CPN-1 and shows the label and %, or the server message. The amount comes from the server (Decision 7). F1 cannot happen: nothing stored is mutated. P3. |
| PR-11, API-RES-1, F2, F-02, D4, D22 | Server quote only under `commission_only`; requires auth (401 for guests) | `booking-detail.tsx:280-356`; `back/routes/reservationRoutes.js:66` | `queries/index.ts:88-95` (`useVehicleQuote`) | WIRE | Signed-in users: `POST /api/reservations/quote` in both modes, sending `currency`. Map `totalPrice, platformFee, agencyRevenue, deliveryFee, nights, converted` into `Quote`. Guests: P2 estimate with `source:'estimate'` (Decision 2). |
| PR-12 | `previewPlatformFee`, `computeOnlineSplit`, `onSiteRemainderMad` computed from the front estimate | `paymentFlow.ts:99-158` | `domain.ts:175-178` (`payOnline`, `payAtPickup`) | WIRE | `payOnline = commission_only ? platformFee : totalPrice`; `payAtPickup = totalPrice − platformFee`, all from the server. This removes the 3 MAD gap of LOGIC §2.3. |
| PR-13 | Currency formatting rules; hard-coded `${n} MAD` strings | `currencyFormat.ts:21-61`; `reservationsHistory.tsx:211,894` | `src/lib/format.ts:14-23`; `app/state/preferences.tsx:36` | DONE | Display money always goes through `formatMoney`. Charged amounts in EUR/USD: Decision 9. |
| PR-15, F5, D23 | Sidebar total differs from the checkout total | `listingDetails.tsx:439-459,2023-2262` | the same `qk.quote(id, search)` key feeds `BookingCard` and `CheckoutSummary` | DROP | Legacy bug. One number everywhere. |
| PR-16 | Checkout extra-day row (display only, raw price) | `booking-detail.tsx:370-389,1987-1996` | `BookingCard.tsx:105-112`; `domain.ts:169-170` (`Quote.extraDay`) | DONE | The grace note shows from 2 h; the extra day is inside the quote's day count. |
| PR-17, D21 | Edit-modal proportional repricing, no min-days | `booking-detail.tsx:2308-2373` | — | DROP | No edit modal (AV-01b). |
| PR-18, API-AGY-2 | Agency rule statements (bool / km threshold / free text), default document, HTML highlighting | `listingDetails.tsx:518-590,3383-3400` | `VehicleSections.tsx:113-120` (`vehicle.rules`) | WIRE | Map `GET /api/agency-rules/public/:agencyId` with the same statement rules into `string[]`. Format the km price with `formatMoney`. Render as text, no `innerHTML`. |
| PR-19 | Amber underline on seasonal days in the calendar | `listingDetails.tsx:1164-1168` | — | DROP | Its source (PR-06) is not what the server uses. |
| API-CFG-1, API-CFG-2 | Platform config `GET /api/config/platform`: min days (cached), payment mode (second, uncached call) | `platformConfigService.ts:30`; `booking-detail.tsx:256` | `queries/index.ts:21` (`staleTime: Infinity`) | WIRE | One call. Map `minRentalDays`, `onlinePaymentMode`, `longStayDiscounts`, `activitiesEnabled`, `popularDestinations` (`back/controllers/configController.js:153-176`). Appendix A adds `minRentalDays` and `longStay.enabled`. |

### 3.4 Vehicle page content

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| API-AGY-1, IMG-3 | Agency card: name, logo, manager, member since | `listingDetails.tsx:950,996,1432-1439` | `VehicleSections.tsx:36-75` («Attribuée à la confirmation») | DECIDED | Agency identity is not shown before confirmation (Decision 13). AGY-1 is not called. |
| API-RAT-1, API-RAT-2, H12, H13 | Reviews: agency-wide list and average, each fetched twice; shows 5.00 with zero reviews | `listingDetails.tsx:832-835,898,908,914-921,1544-1546` | `VehicleSections.tsx:129-166` | WIRE | `vehicle.rating` comes from `GET /api/cars/:id/average-ratings` (null when `totalReviews` is 0, which fixes H12). The written list is not shown (Decision 14). One request (H13). |
| API-RAT-3, F-22 | Rating form on the vehicle page for any signed-in user (5 scores + comment; an empty comment → 400 → `alert`) | `listingDetails.tsx:837-935,852` | — | DROP | Rating moves to Trips after a completed rental (Decision 14, TR-07). |
| API-AGY-4 | Cancellation-policies modal (`GET /api/cancellation-policies`) | `CancellationPolicyModal.jsx:16`; `listingDetails.tsx:1223` | `VehicleSections.tsx:78-124` (refund tiers) | DROP | The vehicle refund is the server's `evaluateVehicle` tiers (`back/services/cancellationPolicyService.js:57-92`), shown by PAY-12. The generic policy list is not what the client gets refunded. |
| ROUTES §5 vehicle, STORAGE §5 Leaflet | Interactive Leaflet map (Carto tiles) of the city | `listingDetails.tsx:2975`; `core/maps/MapMini.tsx` | `AreaMap.tsx:2` (illustrated SVG zone) | DECIDED | Illustrated zone map from the design. The exact address is sent after confirmation. No tile provider is needed. |
| H14 | «Agency months» block behind `false &&`; its helpers still run | `listingDetails.tsx:249-289,1432` | — | DROP | Dead code. |

### 3.5 Checkout and booking

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| CK-01 | Validation order: first name; last name (guests); e-mail (presence); country; city; phone 9–10 local digits; delivery address; licence (< 2 years blocks); terms. Scroll to the first error | `booking-detail.tsx:495-551,1700-1730` | `checkoutForm.ts:267-304`; `CheckoutPage.tsx:90-113` | BUILD | Present: names, e-mail format, phone, licence, terms, address, opening the form on error. Missing: country. `city` is posted from the search city (`back/controllers/reservationController.js:636-641` stores both). P3. |
| CK-01b | Phone: dial-code select + up to 10 digits; dial code detected from the stored number | `booking-detail.tsx:109-111,1540-1590` | `DriverSection.tsx:279-287` (fixed `+212`, `^0?[5-7]\d{8}$`) | BUILD | Foreign customers must be able to book: dial code (default +212) plus local digits, posted as `phoneNumber` = dial code + digits (Decision 34). P3. |
| CK-01c | City mismatch alert (chosen city ≠ the car's cities) | `booking-detail.tsx:874-883` | — | DROP | The rental city is the vehicle's search city; there is no free choice to mismatch. |
| CK-01d | Default country = first option (Morocco) | `booking-detail.tsx:486-493,1193-1204` | — | BUILD | With the country field: Maroc by default. P3. |
| CK-01 licence | Licence options `less_than_2_years`, `2_to_4_years`, `5_years_plus`; the server blocks four «less than» values | `booking-detail.tsx:1700-1730`; `back/controllers/reservationController.js:389-391` | `checkoutForm.ts:260-265` (`lt2`, `2`, `5`, `10`) | WIRE | Map `lt2`→`less_than_2_years` (blocked in the UI and on the server), `2`→`2_to_4_years`, `5`/`10`→`5_years_plus` (Decision 33). |
| CK-02 | Expired token at submit: logout, then hard redirect to `/authentication/login?session=expired&redirect=` | `booking-detail.tsx:726-734`; `sessionExpiry.ts:39-47` | `CheckoutPage.tsx:116-133`; `LoginPage.tsx:19-22` | WIRE | The http client checks `exp` before an authed write and turns a 401 into a session reset plus a login redirect with `session=expired` (AU-02). The search is in the URL, so nothing is lost. |
| CK-03, D32 | Sign-in before reserving (AuthGate, Google first), then `proceedReserve` resumes; marketing consent pre-ticked | `listingDetails.tsx:297-302,3341-3353`; `AuthGate.tsx:17-132,416-433` | `VehiclePage.tsx:94-95` (login page with `?redirect=`); `CheckoutPage.tsx:151-176` (guest box) | BUILD | Sign-in sheet on the vehicle page (Google + e-mail) that resumes the reserve flow in place. Remove the checkout guest box (Decision 3). Consent unticked (Decision 28). P1. |
| CK-04, H11 | `draftReservation` written on every change, never reset, kept after logout | `ReservationContext.tsx:74-189` | `useUrlVehicleSearch.ts`; `vehicleSearch.tsx:25-28` | DROP | URL state replaces it. The legacy key is removed at boot (L6). |
| CK-05, D31 | InitiateCheckout pixel fires at the top of every Pay click, before every guard | `booking-detail.tsx:671-697,1174-1185` | — | BUILD | Fire once per valid submit, with the value from the server quote (Decision 18). P9. |
| API-RES-2, PAY-08, F-08 | `POST /api/reservations` multipart (fields in order, local dates, `paymentMethod`, `currency`, `couponCode`, X-Meta headers); 400/409/502/503 statuses | `booking-detail.tsx:1209-1304,1280` | `queries/index.ts:135-144` (`useCreateVehicleBooking`); `CheckoutPage.tsx:90-108` | WIRE | Build the FormData exactly (API-RES-2). `paymentMethod=online_payment` is mandatory (risk 3), `client` = id or `""`, `sameReturnLocation=true`, `returnLocation=""`, times, `currency` = effective currency. Omit `deliveryFee`: the server ignores it (F-08). Keep the X-Meta headers (F-07). The result returns `{booking, payment}` (Appendix A). |
| PAY-01 | Cash on delivery disabled; payment type hard-coded `card` (cash branch unreachable) | `paymentFlow.ts:16-40`; `booking-detail.tsx:67,736-752` | no cash UI | DONE | Online payment only. Sending the field is part of API-RES-2. |
| F17, D10 | Legacy `#sign_in_modal` block with no trigger | `booking-detail.tsx:2474-2590` | — | DROP | Dead code. |
| F18, D33 | Money rules written inside JSX handlers (extraction process issue) | LOGIC §6 | — | DROP | Process item of the old refactor plan. It does not apply to a rebuild: money rules live in `services/http` and `lib/`. |
| H2 | Checkout defaults missing times to `12:00` | `booking-detail.tsx:319-320,406-407,428-429,1250-1251` | `app/state/defaults.ts:100-111` (10:00) | DECIDED | The search always carries times (Decision 37). |
| H7 | Effect order; the client prefill overwrites a typed first name on every `client` change | `booking-detail.tsx:212-493,476-484` | `checkoutForm.ts:307-320` (`driverDefaults` only at form creation) | DONE | Defaults are set once; typed values are never clobbered. |
| ROUTES row 10 | Direct load of the checkout URL without a draft throws a TypeError (no ErrorBoundary) | `booking-detail.tsx:1341` | `CheckoutPage.tsx:31-63`; `src/app/RouteError.tsx` | DONE | The checkout reads the URL and has loading, not-found and error states. |

### 3.6 Payment (Stripe)

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| PAY-02 | Payment mode from config: title, «today» amount, partial notice when there is an on-site remainder | `booking-detail.tsx:253-267,2056-2096` | `PaymentSection.tsx:12-58`; `CheckoutSummary.tsx:36-41` | WIRE | Mode from `GET /api/config/platform`; amounts from the server quote. |
| PAY-03 | Pay button: disabled while the amount is unknown; label «calcul…», «Payer X» or «Continuer» | `booking-detail.tsx:593-605,705-708,1144-1164` | `CheckoutPage.tsx:195-205,221-229` | DONE | Disabled until the quote arrives; the label carries the «today» amount. |
| PAY-04 | Paid means a Stripe status of `succeeded` or `requires_capture` | `paymentFlow.ts:50-54` | — | BUILD | P4. |
| PAY-05, API-RES-3, F1 | Intent reuse: same `payloadKey` → reopen the same intent; a different key → `PATCH abandon-payment` (fire and forget), then a new reservation | `booking-detail.tsx:671-845,758-786` | — | BUILD | Key = vehicle, dates, times, rentalType, delivery address, coupon, currency (not the total, which comes from the server). P4, Decision 8. |
| PAY-06 | `zeroFee` → success page; no `clientSecret` → generic error; modal props; `carLabel` renders `[object Object]` | `booking-detail.tsx:788-828` | `CheckoutPage.tsx:106` (always goes to the confirmation) | BUILD | zeroFee → confirmation, else the card step. A missing secret gets a clear French error. The label bug is not reproduced. P4. |
| PAY-07, F7, D25 | 503 → inline «Devise temporairement indisponible…»; the orphan reservation in `data` is not tracked | `booking-detail.tsx:829-843`; `back/controllers/reservationController.js:704-721` | `CheckoutPage.tsx:115-133` (shows `ApiError.message`) | BUILD | Show the server message. Record `data._id` from a 503/502 body and abandon it before the next create (fixes F7). P4. |
| PAY-09, API-PAY-1, API-PAY-2, H18 | PaymentModal: `GET /api/payments/config` → `loadStripe` (memoised on the first key); `confirmPayment(redirect:'if_required')`; then `POST /api/payments/finalize` (errors ignored) | `PaymentModal.tsx:37-38,74-109,154-188` | `PaymentSection.tsx:85-93` (placeholder) | BUILD | Stripe PaymentElement in a sheet with the reservation's `clientSecret`. Memoise per publishable key. Finalize, then the confirmation page (Decision 8). P4. |
| PAY-10 | Leave guard while an unpaid intent exists (`beforeunload` + back-button sentinel); legacy keeps the sentinel after zeroFee | `useLeaveCheckoutGuard.ts:25-120`; `booking-detail.tsx:136-148,2253-2283` | — | BUILD | Guard only between intent creation and payment, cleared on paid or zeroFee (the stale sentinel of LOGIC §3.1 is not reproduced). Use React Router `useBlocker`. P4. |
| PAY-12, H16 | `refundPolicyPreview`: tiers by lead time (≤2 d full; ≤4 d full then minus commission; else full, minus commission, half), pickup read as a UTC wall time like the server | `paymentFlow.ts:165-203`; `back/services/cancellationPolicyService.js:57-92` | `queries/index.ts:102-103`; `mockApi.ts:167-183` (mock reads local time) | WIRE | Port `refundPolicyPreview` and `vehiclePickupDateTime` byte-for-byte into the http `refundPolicy`, with boundary tests (2 d, 2 d + 1 ms, 4 d, 4 d + 1 ms). Keep the UTC reading (H16). |
| ROUTES §2 checkout (capture) | Card pre-authorised (`capture_method: manual`), captured when an agency accepts, released when none does | `back/services/stripeService.js:87-90` | `PaymentSection.tsx:61-75` (explains it) | SERVER | Stripe + the backend do it; the front only explains it. |
| F7 (backstop) | Unpaid `awaiting_payment` carts are swept after 30 minutes | `back/workers/paymentExpiryWorker.js:15,35-41` | — | SERVER | The P4 abandon call is still sent so the slot frees at once. |
| H19, D31 | Purchase pixel and CAPI headers fire at reservation creation, once per retry | `booking-detail.tsx:1290-1301` | — | DECIDED | Purchase fires once, when the card is authorised or a zeroFee booking is created (Decision 18). P9. |

### 3.7 Booking success

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| BS-01 | "Loading…" until the draft has a car; reference `CD-` + last 6 of the id; total, charged part and balance = `max(0, round(total − chargedPortionMad))`; reads router state then the context | `booking-success.tsx:95-296,139-141,161-164,228-234` | `ConfirmationPage.tsx:23-65,135-150`; `queries/index.ts:155-161` | WIRE | `bookings.get(id)` → `GET /api/reservations/client/:id` (exists, auth: `back/routes/reservationRoutes.js:69`). `ref` = `voucher.code`, else `CD-${id.slice(-6).toUpperCase()}`; `pin` = `voucher.pin`. «Restant à la prise en charge» from `payment.chargedPortionMad`, not `total − payOnline` (`ConfirmationPage.tsx:147-148`). Map statuses to pending/confirmed. |
| BS-01 polling | (new) The page polls every 2 s while pending and toasts when an agency confirms | — | `queries/index.ts:155-161`; `ConfirmationPage.tsx:40-47` | DECIDED | Poll every 10 s, only while the page is open (Decision 31). |
| BS-02 | ICS: floating local times, default 12:00, RFC 5545 escaping, UID `id@cardnd.com`, file `cardnd-<ref>.ics` | `booking-success.tsx:38-93,236-258` | `src/lib/ics.ts:1-53`; `src/lib/ics.test.ts` | DONE | Same rules, using the booking's own times. |
| ROUTES §2 confirm (back trap) | Back button pushes a sentinel and opens an exit modal («accueil» or stay) | `booking-success.tsx:102-133` | — | DROP | UI noise. Back works normally. |
| ROUTES §2 confirm (contact), F13 | `tel:` and WhatsApp `wa.me/212708282195` links (no chat CTA, F13) | `booking-success.tsx:490-505` | `ConfirmationPage.tsx:152-161` («Chat Cardnd») | BUILD | Add the WhatsApp link with the support number (Decision 27). P14. |
| ROUTES §2 confirm (cross-sell) | (new) «Complétez votre séjour» shows three experiences | — | `ConfirmationPage.tsx:170-197` | WIRE | Use `GET /api/client/cross-sell/activities?city&from&to` (API-ACT-16) instead of the generic list. |

### 3.8 Trips (cancel, extend, rate, carts)

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| TR-01, API-STA-2, F14 | One list from `GET /api/stats/client/reservations` (vehicles + activities), newest first, 10 per page, en-US dates; without a token → login | `reservationsHistory.tsx:272-402,493-509,997-1054` | `TripsPage.tsx:18-61`; `TripCard.tsx`; `SignInGate.tsx` | WIRE | Map rows to `Trip[]` and carts to `Cart[]`. Status map: `pending_validation`, `broadcast`, `awaiting_response`, `wait_requested`, `pending` → pending; `confirmed`; `completed`, `no_show` → completed; `cancelled`, `cancelled_agency`, `declined`, `failed` → cancelled. Tabs instead of paging (Decision 15). |
| TR-02 | A cart = not an activity and status `abandoned` or `awaiting_payment`; it shows only Resume and Delete | `abandonedCart.ts:18-26`; `reservationsHistory.tsx:832-935` | `TripsPage.tsx:120-137`; `CartCard.tsx` | WIRE | Same predicate in the mapper. |
| PAY-11, API-RES-4, F-09, CUR-01 | Resume a cart: `PATCH resume-payment {currency}` → PaymentModal; error code → per-card message; `NOT_ONLINE`/`EXPIRED_CART` fall into "generic" with no refetch | `reservationsHistory.tsx:548-600,1100-1121`; `abandonedCart.ts:51-64` | `CartCard.tsx:19-22` (opens the vehicle page instead) | BUILD | Call resume-payment with the effective currency, open the P4 card sheet, then refetch. Map every server code (`ALREADY_PAID`, `VEHICLE_UNAVAILABLE`, `EXPIRED_CART`, `EXPIRED_DATES`, `NOT_RESUMABLE`, `NOT_ONLINE`, `RATE_UNAVAILABLE`; `back/controllers/reservationController.js:2610-2627`) to French text and refetch, except `RATE_UNAVAILABLE` (fixes F-09). Show the `commission_only` on-site remainder. P5. |
| TR-05, API-RES-5 | Delete a cart: confirm, `PATCH hide`, refetch; error on the card | `reservationsHistory.tsx:609-625,1123-1160` | `CartCard.tsx:290-297`; `queries/index.ts:171-177` | WIRE | `removeCart(id)` → `PATCH /api/reservations/:id/hide`. |
| TR-03, API-RES-6 | Vehicle cancel: offered when status ∉ {cancelled, cancelled_agency, declined, failed, completed}; one of 5 reasons, note ≤ 500, extra questions when pickup ≤ 48 h; refund outcome step; `&apos;` label bug | `CancelReservationModal.tsx:54-249`; `reservationsHistory.tsx:739` | `CancelTripSheet.tsx:24-34`; `TripCard.tsx:224-235` (confirmed vehicles only) | BUILD | Offer cancel for every non-terminal vehicle trip whose start day is after today (the server rule, `back/controllers/reservationController.js:2358-2370`). Reasons = the server list (`cheaper_offer`, `plans_changed`, `support_no_contact`, `car_mismatch`, `other`, `:2376`). Note and 24/48 h questions as in legacy. The amount comes from `GET /api/reservations/:id/cancel-preview` (`back/routes/reservationRoutes.js:71`), then the outcome step (Decision 16). P5. |
| TR-03 (server rules) | Cancel refused for `cancelled`/`declined`/`completed` or once the start day is reached; refund tier `full` / `minus_commission` / `half` from lead time and cancel gap | `back/controllers/reservationController.js:2358-2370`; `back/services/cancellationPolicyService.js:57-92` | — | SERVER | `PATCH /api/reservations/:id/client-cancel` and `GET /api/reservations/:id/cancel-preview` decide; the front shows the answer. |
| PAY-11 (server rules), TR-05 (server rules) | Resume refused once the pickup day has passed; only carts can be hidden | `back/routes/reservationRoutes.js:78-83` | — | SERVER | `resume-payment` and `hide` return the codes the P5 messages map. |
| TR-03 activity, API-ACT-13 | Activity cancel: `window.confirm`, `PATCH /api/client/activity-reservations/:id/cancel`, `alert` on error; offered when status ∉ {cancelled, completed, no_show} | `reservationsHistory.tsx:627-634,812-819` | — (no cancel for experiences) | BUILD | A confirmation sheet with the activity policy text (AC-03), then the server refund shown. No native dialogs (Decision 38). P5. |
| TR-04, API-RES-7 | Extend: offered for pending/confirmed without a request; new date between return + 1 and + 30; front price preview; UTC date (D20); «Extension Pending» pill | `ExtendReservationModal.tsx:15-118`; `reservationsHistory.tsx:517-523,968-977` | `TripCard.tsx:89-92` (toast «contactez l'assistance») | BUILD | Extension sheet: date (local `yyyy-MM-dd`), time (default the current return time), reason. `POST /api/reservations/:id/request-extension`. No front price: the server prices it and the agency confirms (Decision 15). «Prolongation demandée» pill when `extensionRequest.status === 'pending'`. P5. |
| TR-06, API-RES-8, API-ACT-12 | Voucher PDF download: vehicle `bon-reservation-<code>.pdf`, activity `cardnd-voucher-<code>.pdf`; `alert` on error | `reservationsHistory.tsx:636-666` | `MiniVoucher.tsx` (QR, reference, PIN; no PDF) | BUILD | «Télécharger le bon (PDF)» on confirmed and completed trips with a voucher. Errors as a toast. P5. |
| TR-07, API-RAT-5 | Completed = `completed` and return date in the past (activities: completed, or confirmed and slot passed). Review pill; «Contacter l'agence» when confirmed and an agency thread exists | `reservationsHistory.tsx:529-537,939-966`; `:307-318` | `TripCard.tsx:250-252` (`canRate`); `TripsPage.tsx:15` | WIRE | `canRate` = completed and not in `GET /api/ratings/client` (indexed by car). The agency thread link comes with P8. |
| API-RAT-4, F-22 | Vehicle rating: 5 scores (service, carCondition, valueForMoney, carPerformance, cleanliness) + a required comment | `RatingModal.tsx:108`; `reservationsHistory.tsx:1059` | `TripRating.tsx:1-37` (one 1–5 star value, no comment) | BUILD | Rating sheet with the 5 criteria and a comment (the server rejects an empty comment). `POST /api/cars/:carId/ratings`. P5, Decision 14. |
| API-ACT-14 | Activity rating: knowledge, fun, value, communication, accuracy + comment; 409 when too early or already rated | `ActivityRatingModal.tsx:61` | — | BUILD | The same sheet with the activity criteria. P5. |
| TR-09 | Activity paid label: payment amount when succeeded or `requires_capture`, else `${total} MAD`; «Bloqué · non débité» badge | `reservationsHistory.tsx:203-212,792-797` | `TripCard.tsx:52-56` («payés») | WIRE | Show «pré-autorisé» for `requires_capture`, «payé» for `succeeded`, through `formatMoney` (no hard-coded MAD). |
| API-STA-5, API-RAT-7, S3 | Home: 2 s after load, the first completed unrated reservation opens a rating prompt, once per tab per client | `useCompletedReservationCheck.ts:25-61`; `home-one.tsx:155,748` | — | BUILD | Same trigger and the same session key `rating_modal_shown_<clientId>`; opens the P5 rating sheet. P5. |
| ROUTES §2 trips (re-book) | (new) «Réserver à nouveau» on finished trips | — | `TripCard.tsx:196-205` | DONE | New behaviour; no legacy equivalent. |
| H17 | Cancel warnings use `startDate` only, not the pickup time | `CancelReservationModal.tsx:72-75` | — | DECIDED | Warnings use start date + pickup time, local (Decision 16). |

### 3.9 Favourites

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| API-WL-1…WL-7, API-WL-9, API-WL-10, F-20 | Vehicle wishlist: `GET /api/wishlist` (ids or full vehicles), `POST`/`DELETE /api/wishlist/:carId` on home, results, alternatives, favourites and agency; duplicate add → 400 swallowed | `home-one.tsx:379,406,413`; `listing-grid.tsx:565,588,594`; `AvailableCarsModal.tsx:70,73`; `userwishlist.tsx:44,70,74`; `agency.tsx:125,152,157` | `useFavouriteToggle.ts:10-27`; `queries/index.ts:186-206`; `FavouritesPage.tsx` | WIRE | `favourites.ids/list/toggle`. `toggle` needs the kind (vehicle or activity, Appendix A). Treat a 400 «already» as success (F-20). |
| WL-01 seed, API-WL-11, API-WL-12 | Activity wishlist on the favourites page: list and remove (only when activities are on) | `userwishlist.tsx:54,84`; `ActivityDetails.tsx:90-123` | `FavouritesPage.tsx` (experiences list) | WIRE | `GET /api/activity-wishlist`, `DELETE /api/activity-wishlist/:id`; skipped when activities are off. |
| API-WL-13…WL-16 | Heart on activity cards and the activity detail; guests → auth, then resume | `ActivityGrid.tsx:74,83,86`; `ActivityDetails.tsx:93,102,105` | — (`ExperienceCard.tsx` has no heart; `FavouriteButton` is used only by vehicles) | BUILD | `FavouriteButton` on `ExperienceCard` and the detail page, kind `activity`. P6. |
| ROUTES §2 favs (guest heart) | Guest heart → `/authentication/register` (no request) | `home-one.tsx:399`; `listing-grid.tsx:582`; `userwishlist.tsx:67` | `useFavouriteToggle.ts:18-23` | DONE | Toast + login page with `?redirect=` back to the page. |

### 3.10 Auth and session

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| AU-01, AU-07, API-AUTH-4 | Session boot from `jwt_token` + `auth_client`; an expired or partial session is cleared; `GET /api/client/auth/me` merges into the stored client | `AuthContext.tsx:71-90,133,168` | `queries/index.ts:30` (`useSession`) | WIRE | `auth.session()` reads the two legacy keys (L1, L2), checks `exp`, then refreshes from `/me` and writes back the merge (`clientId` and `_id` kept). |
| API-AUTH-1 | E-mail sign-in; error codes `INVALID_CREDENTIALS`, `ACCOUNT_NOT_FOUND`, `GOOGLE_AUTH_ACCOUNT`, 429, ≥ 500, network | `authService.ts:50`; `AuthGate.tsx:19-67` | `LoginPage.tsx:37-59`; `queries/index.ts:43-49` | WIRE | Map each code to a French `ApiError` message (the AuthGate copy). Write L1/L2. |
| AU-06, API-AUTH-2, F-25 | Sign-up = register then login (2 POSTs); trim differs between screens | `AuthGate.tsx:116-117`; `signup.tsx:48-51` | `RegisterPage.tsx:40-45`; `schemas.ts:69-74` (trimmed) | WIRE | One POST: use the token and client returned by register (map `clientName` and `clientname`). `EMAIL_EXISTS` (409) → message with a link to sign in. |
| AU-05, API-AUTH-3 | Google sign-in: Google button → credential → `POST /api/client/auth/google` | `AuthGate.tsx:416-433`; `AuthContext.tsx:106-119` | `AuthOptions.tsx:46-49`; `api.ts:92` (`google()` without a credential) | BUILD | Google Identity Services button, credential passed to `auth.google(credential)`. Errors `INVALID_GOOGLE_TOKEN`, `ACCOUNT_CONFLICT`. P7. |
| AU-02, F-26 | 401 → logout + login redirect, only on `axiosInstance` and not on auth endpoints; raw-axios calls never log out | `sessionExpiry.ts:50-61`; `axiosInstance.ts:31-43` | — | WIRE | One http client for every authed call. On a 401 with a stored token, outside the auth endpoints: clear the session and go to login with `session=expired&redirect=` (no-op on auth pages). The legacy split is not reproduced. |
| AU-03, F16, D29 | `redirect` param not checked for same origin; sign-up reads `redirectTo` | `login.tsx:35-38,157`; `signup.tsx:28,53` | `useAuthNavigation.ts:7-9,19` (`safeRedirect`) | DONE | Only in-app paths are followed (F16 fixed). The `redirectTo` alias for old links is in P15. |
| AU-04 | `?session=expired` → toast «Votre session a expiré…» | `login.tsx:41-46` | `LoginPage.tsx:19-22` (inline Alert) | DONE | Inline notice instead of a toast. |
| AU-08, API-AUTH-6, API-AUTH-7, F-01 | Forgot password → toast → login. Reset expects a `?id=&token=` link and posts `token`; the server reads `code` → always 404 | `forgotpassword.tsx:17-26`; `resetpassword.tsx:37-80`; `back/controllers/clientauthController.js:957-1011,1065-1088` | `ForgotPasswordPage.tsx:24,34`; `ResetPasswordPage.tsx:27,33-34`; `schemas.ts:80-90` | WIRE | Keep `clientId` from the forgot response and pass it to the reset page (`?id=`). Post `{clientId, code, password}` (fixes F-01). `GOOGLE_AUTH_ACCOUNT` → «compte Google» message. `auth.resetPassword` gains `clientId` (Appendix A). |
| AU-09 | Sign-up password: 8+ characters, an upper-case letter and a digit (reset rule rejects special characters, D5) | `signup.tsx:34-53`; `resetpassword.tsx:53` | `schemas.ts:49-60` | DONE | Same rule for sign-up and reset; special characters accepted (the server only needs 8). |
| ROUTES §2 auth (logout) | Menu logout clears `jwt_token` and `auth_client`; stays on the page | `header.tsx:49`; `AuthContext.tsx:182`; `authService.ts:89-92` | `AccountMenu.tsx:127-131`; `queries/index.ts:58-69` | WIRE | `auth.logout()` removes L1, L2 and L3. Same behaviour on every logout path (STORAGE §2). |
| ROUTES §7 risk (password log) | Sign-up logs the password to the console | `signup.tsx:31` | — | DROP | Bug, not reproduced. |

### 3.11 Profile and account

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| TR-08, API-STA-1, API-STA-3, API-WL-8 | Profile: stats (reservations, reviews, rating), 3 upcoming trips, 3 favourites; redirect home when signed out | `profile.tsx:95-98,120,174,207` | `ProfilePage.tsx:78-85`; `queries/index.ts:209-210` | WIRE | `profile.stats()` from `GET /api/stats/client/dashboard` plus the favourites count. A signed-out visitor gets the signed-out profile, not a redirect. |
| API-AUTH-5, API-AUTH-8, IMG-4 | Edit profile (multipart, changed fields only): date of birth, phone, name, bio, picture ≤ 10 MB or removal | `EditProfileModal.tsx:151,291` | `EditProfileSheet.tsx:37` (toast «arrive bientôt», saves nothing) | BUILD | Save through `POST /api/client/auth/profile/update`; picture upload and removal; avatar URL builder IMG-4. P13. |
| API-AUTH-9 | Spoken languages `{languages:[{name,level}]}` | `profile.tsx:237` | — | DECIDED | Not carried in this wave (Decision 35). The data stays on the server. |
| API-AUTH-12 | Profile partner status: «Devenir partenaire» or «Mode Agence» (`dashboardUrl`) | `profile.tsx:148,422,430,477,489` | `ProfilePage.tsx:70` (always the partner page) | BUILD | `GET /api/client/auth/partner/status`; approved → external link to `dashboardUrl`. P13. |
| API-RAT-6, API-RAT-8 | «Mes avis»: list with filters and summary; delete after confirmation | `userreview.tsx:144,181` | `ReviewsPage.tsx:12-33` (empty state only) | BUILD | List from `GET /api/ratings/client`, delete with `DELETE /api/ratings/:id` (403 when not the owner). P13. |
| ROUTES §2 profile (security) | (new) «Sécurité» sends a reset e-mail | `forgotpassword.tsx` | `SecuritySheet.tsx:6-29` («Lien envoyé») | WIRE | The server e-mails a 6-digit code, not a link: fix the copy and continue on the reset page with `clientId` (AU-08). |
| ROUTES §2 profile (contact) | `tel:` and WhatsApp links | `profile.tsx:786,792` | `ProfilePage.tsx:72` (Assistance row) | DONE | Assistance row → contact page (numbers: Decision 27). |

### 3.12 Messages and chat

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| CH-01, CH-02, API-CHT-3 | One conversation list (`GET /api/conversations/my?channel=all`) shared by the header badge, trips and messages; no second socket | `ChatInboxContext.tsx:155`; `reservationsHistory.tsx:221,252-257,958-966` | `queries/index.ts:211-212` (`useThreads`, polling every 3 s); `useUnread.ts:4-8` | WIRE | Map threads (channel, agency party, last message, unread). Unread = the sum of unread counts, capped «99+». Polling stops once the socket (P8) is live. |
| API-CHT-4, API-CHT-5 | Open a thread: conversation (`canWrite`) and messages paged 50 by 50 (`before`) | `useAgencyThread.ts:84-111`; `useClientChat.ts:101,173` | `MessagesPage.tsx`; `ThreadView.tsx` | WIRE | Load the first page. Older pages («Messages précédents») and the closed-thread state (`canWrite:false`) are in P8. |
| API-CHT-6, API-CHT-7 | Send a message (deduped by `_id`, 429 throttle); mark read with the last `messageId` | `useClientChat.ts:191,108,276`; `useAgencyThread.ts:95,126` | `queries/index.ts:213-226`; `MessagesPage.tsx:84-95` | WIRE | `send` and `markRead(threadId, lastMessageId)`. |
| API-CHT-1, API-CHT-2 | Support thread: find the open one (`channel=support`), else create it on demand | `useClientChat.ts:128,138,157` | — (the mock always has a support thread) | BUILD | Create the support conversation on the first message. P8. |
| API-CHT-8, API-CHT-9 | Bot buttons (optimistic, reverted on error); satisfaction rating 1–5; «Nouvelle conversation» when resolved | `useClientChat.ts:245,263`; `ChatBubble.tsx` | `quickReplies.ts:4-7` (static suggestions, not bot buttons) | BUILD | Render bot buttons from the messages, `POST bot-response`, star rating when resolved. P8. |
| ROUTES §4.10 / API §3 socket, F-14, L4 | Socket.IO with `auth.token`: `register`, `chat:join` (re-join on reconnect), `chat:new_message`, `chat:conversation_updated`, `chat:message_updated`, `chat:typing`, `chat:new_conversation` → refresh, typing start/stop; second socket emits `register` only if the unused `user` key exists | `ChatInboxContext.tsx:179-273`; `useClientChat.ts:32-224`; `useAgencyThread.ts:53-81` | — | BUILD | One socket after sign-in, rebuilt on login/logout; typing indicator; toast on a new incoming message outside the messages page. The `user` key is not used (F-14). P8. |
| ROUTES §4.10 ChatBubble, API-STA-4 | Floating bubble on every page when there is an active reservation or an open agency thread: tooltip, last-message preview card, full chat window | `ChatBubble.tsx:104,1224`; `router.tsx:95` | `DesktopHeader.tsx:79-80` and `BottomNav.tsx:75-80` (unread badges); `MessagesPage.tsx` | DECIDED | No floating bubble: the messages page, unread badges and a toast on new messages (Decision 17). STA-4 is not called. |
| ROUTES §4.1 (messages entry) | «Messages» menu item only when the client has ≥ 1 conversation | `header.tsx:285`; `header2.tsx:245` | `AccountMenu.tsx:83-85`; `Footer.tsx:40-42` | DECIDED | Always shown; the page has an empty state (Decision 17). |

### 3.13 Experiences

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| API-ACT-1 | List: `GET /api/client/activities?city&categoryId` | `ActivityGrid.tsx:136` | `ExperiencesPage.tsx:30`; `queries/index.ts:112-118` | WIRE | Map cards (`fromPriceMinor/100`, compare-at, rating, duration). The duration filter is applied in the front (the server has none). |
| ROUTES §3 exp (query) | `/activities?city=&date=&categoryId=` drives the list (e-mails, cross-sell links, search) | `ActivityGrid.tsx:36-39`; `ActivitySearchNav.tsx:16-20,92` | `experienceSearch.tsx:16-30` (state only, not read from the URL) | BUILD | Read and write `city`, `date`, `categoryId` in the URL. P15. |
| API-ACT-17 | Category strip only with `REACT_APP_ACTIVITY_CATEGORIES=true` (off by default) | `ActivityFilterModal.tsx:92`; `featureFlags.ts:31` | `ExperiencesPage.tsx:31-39` (chips always shown) | DECIDED | Categories always shown, from `GET /api/categories?type=activities` (Decision 29). |
| API-ACT-2, API-ACT-3, AC-05c (URL) | Detail by `publicId`, or by id on the legacy path; canonical `replace` to `/activities/:city/:slug/:publicId` (second GET) | `ActivityDetails.tsx:66-88,72-73` | `router.tsx:191-212`; `paths.ts:24` (links use `/activities/details/:id`) | BUILD | Fetch by `publicId` on the canonical route and by id on the legacy one. Links use the canonical path; the legacy path redirects to it (one GET). P10. |
| AC-01, API-ACT-4, F-23 | Quote: debounced 250 ms, last request wins; body = option, slot, date, startTime, participants (adults, children, infants), grant, add-ons, pickup; with a grant → auth client | `useActivityQuote.ts:19-58`; `activityQuote.ts:78-145` | `queries/index.ts:125-132`; `mockApi.ts:134-165` | WIRE | `experiences.quote` → `POST /api/client/activities/:id/quote` with the full selection; minor units → MAD; show `bookable`, `blockedBy`, `cutoffAt`; send the token when a grant is present. React Query keys replace the ticket guard. |
| AC-02 | `fromPrice`, compare-at and option prices (`per_group` → group price) | `activityQuote.ts:151-202`; `ActivityDetails.tsx:162-167` | `ExperienceDetailPage.tsx:40-53` (`packUnit`) | WIRE | Map option prices into `ExperiencePack`. Tiered and per-person unit prices come from the quote breakdown, not from fixtures. |
| AC-03 | Cancellation copy by policy; a custom `fullRefundHoursBefore` wins | `activityPolicy.ts:44-50` | `ExperienceDetailPage.tsx:159` (`e.cancellation` pill) | WIRE | Build `Experience.cancellation` with the same rules (flexible / moderate / strict / custom hours, `back/services/cancellationPolicyService.js:10-39`). |
| AC-05 | Options sorted, default option; participant bounds by pricing mode; start times from schedules; slot match (date + time + open + option); switching option resets pickup, answers, ages and add-ons | `activityPricing.ts:18-144`; `ActivityBookingCheckout.tsx:156-218,488` | `selection.ts:55-71`; `DayStrip.tsx` | BUILD | Add start-time choice, slot resolution, infants, bounds from the option (not only `maxGroup`), and the resets. P6. |
| API-ACT-5, API-ACT-6 | Checkout loads the activity and its open slots | `ActivityBookingCheckout.tsx:123-124` | `queries/index.ts:123-124` (`days`, mock) | BUILD | `experiences.days` / `slots` from `GET /api/client/activities/:id/slots`; day availability is derived from the slots. P6. |
| AC-05b, D20 | Default date `todayISO()` in UTC; next-date loop stores UTC dates | `ActivityBookingCheckout.tsx:27,51-57,137-154`; `ActivityDetails.tsx:40` | `selection.ts:11-15` (local dates) | DROP | Legacy bug (F3d). Local dates are used. |
| AC-05c | Packs hidden until a date is chosen; Reserve disabled when the group is invalid; Reserve requires sign-in | `ActivityDetails.tsx:110-145,190-192,731-735` | `ExperienceDetailPage.tsx:103-110` (sign-in); packs always shown | DECIDED | Sign-in required: DONE. Packs are shown with a default date (ROADMAP decision 5). The group check is part of AC-05. |
| AC-01b | Pay enabled only with a slot, a valid group, required answers, a valid vehicle allocation, name and e-mail, the waiver when required, the grant when eligibility is requested, and a bookable quote | `ActivityBookingCheckout.tsx:180-248,454-458` | `ExperienceCheckoutPage.tsx:104-120` (quote, day open, terms) | BUILD | Add questions, waiver, allocation (drivers/passengers, ages 0–120), physical details and the eligibility gate. P6. |
| AC-01c, API-ACT-7, F8, D26 | Create: guests → auth then resume; `participants` array; `country:'Maroc'`; name split; currency; zeroFee → success; `alert` on error; closing the modal drops the secret (F8); promo code and special requests never sent | `ActivityBookingCheckout.tsx:85,87,250-340,679-695,824-853` | `ExperienceCheckoutPage.tsx:111-125`; `queries/index.ts:145-154` | BUILD | Post the full body (API-ACT-7). Keep the intent so a retry reopens it (fixes F8). Show errors inline. The two dead inputs are not built. Uses the P4 card sheet. P6. |
| AC-04, API-ACT-8, API-ACT-9, L10 | Free-entry eligibility request: checkbox, free counts, proof; request id in `localStorage["activity-eligibility:<key>"]`; resumed on reload; refresh; grant → free quote | `ActivityEligibilityRequest.tsx:4-33`; LOGIC §3.2 | — | BUILD | Same state machine and the same storage key, built from the same participant object shape (`{adults,children,infants}`). Guests are asked to sign in. 429 when > 10 pending. P6. |
| F-27 | `GET /api/client/activity-eligibility/:id` is not behind the activities gate (POST is) | `back/routes/activityReservationRoutes.js:84-85` | — | SERVER | No front impact; noted for the backend owner. |
| ROUTES §3 expCheckout (server checks) | Slot required and open, booking cut-off, option match, waiver, participant counts, pickup coverage | `back/controllers/activityReservationController.js:93-163` | — | SERVER | `POST /api/client/activity-reservations` enforces them; the front shows the French message (P6). |
| ROUTES §3 expCheckout (pickup) | Pickup point picker (`pickup {address, geo, placeId}`), surcharge; the server returns 422 `pickup_required` / out of zone | `ActivityBookingCheckout.tsx`; `back/controllers/activityReservationController.js:152-185` | — | BUILD | Pickup picker on the option when `meetingMode === 'pickup'`; quote with the pickup. P6. |
| API-ACT-10, S4 | Success page: router state, then `sessionStorage["act-booking-<id>"]`, then `GET /api/client/activity-reservations/:id` (unguarded `JSON.parse`) | `ActivityBookingSuccess.tsx:84-108` | `ExperienceBookedPage.tsx:6,14` (`useBooking`) | WIRE | `bookings.get(id)` for experiences → ACT-10. The React Query cache replaces the session copy. |
| API-ACT-11 | Voucher PDF on the success page | `ActivityBookingSuccess.tsx:196` | `ExperienceVoucher.tsx` (no PDF) | BUILD | «Télécharger le bon (PDF)». P6. |
| API-ACT-15 | Resend provider tickets when `providerTickets.status === 'issued'` (429 under 60 s) | `ActivitySupplierContent.tsx:45` | — | BUILD | Button on the success page and the trip card. P6. |
| API-ACT-16 | Activity cross-sell `GET /api/client/cross-sell/activities?city&limit&from&to` on detail and success | `ActivityCrossSell.tsx:34`; `ActivityDetails.tsx:760` | — on the detail page | WIRE | Same rail on the experience detail and the vehicle confirmation (BS row). |
| API-VEH-19 | Vehicle cross-sell row (real vehicles) on activity pages | `VehicleCrossSellRow.tsx:52,84,96` | `CarsCrossLink.tsx:8`; `ExperienceBookedPage.tsx:67-75` (static card → results) | DECIDED | Static cross-link from the design (Decision 29). VEH-19 is not called. |
| ROUTES §2 expDone (placeholder phone) | `tel:+212000000000` placeholder and `mailto:contact@cardnd.com` on the success page | `ActivityBookingSuccess.tsx:408,411` | — | DROP | The placeholder number is a bug; contacts come from Decision 27. |
| ROUTES §2 expDone (back trap) | Back-button trap on the activity success page | `ActivityBookingSuccess.tsx:119,481,506` | — | DROP | UI noise (same as the vehicle success page). |
| AC-06…AC-10 | Seed rules not re-audited ("pinned by the existing tests listed in the seed") | LOGIC.md:140 | — | BUILD | **Cannot verify:** their semantics are not in the audit and the legacy tests are not in this workspace. P6 must read the legacy tests (`activityQuote.test.ts`, `activityReferencePrice.test.tsx`, `activityEligibilityRequest.test.tsx`, `activitySeo*`) and add any missing rule to this file. |
| ROUTES row 43, STORAGE §4.1 | Kill switch: `REACT_APP_ACTIVITIES_ENABLED !== 'false'`; `/activities/*` → `/`; backend gate returns 404 | `featureFlags.ts:19`; `router.tsx:154` | `src/app/ActivitiesGuard.tsx:6-10`; `UniverseSwitch.tsx:18-40` | DONE | Driven by `config.activitiesEnabled`; the build flag is AND-ed in by the http config mapper (Decision 36). |

### 3.14 Partner

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| API-AGY-7 | Partner lead `POST /api/agencyRequests` (multipart: agencyName, managerName, `phoneNumbers[]`, capacity, email, city, zone, address, agencyType, optional `managerAvatar`); 409 duplicate e-mail | `bacamepartner.tsx:150-250,194` | `PartnerForm.tsx:29,70-80,128,146`; `queries/index.ts:227` | WIRE | Map `type`: cars→`cars`, motos→`bikes`; hide «Activités», which the server enum does not accept (`back/models/agencyRequest.js:47-51`, Decision 23). Send the photo (`toLead` drops it today) and an optional zone. 409 → «Une demande existe déjà pour cet e-mail». |
| ROUTES row 7 (auth) | Opening the form requires sign-in (`navigate(login, {state:{from}})`); an expired token keeps the session (STORAGE §2) | `bacamepartner.tsx:132,175-178` | `PartnerForm.tsx:140-144` | DONE | Guests go to login with `?redirect=/join-us`. The expired-token case follows AU-02 (the legacy exception is not reproduced). |
| ROUTES §4.1 (partner link) | «Devenir partenaire» link while not approved | `header.tsx:144` | `DesktopHeader.tsx:58-61`; `AccountMenu.tsx:115-118` | DONE | Shown to everyone; P13 swaps it for «Mode Agence» once approved. |

### 3.15 Content, blog and agency

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| ROUTES rows 12, 13, 21, 23 | Static pages: terms (TOC + PDF `/assets/cardnd-politiques-client-b2c.pdf`), privacy, about, FAQ | `termscondition.tsx:10`; `privacypolicy.tsx`; `aboutus.tsx`; `faq.tsx` | `TermsPage.tsx`, `PrivacyPage.tsx`, `AboutPage.tsx`, `FaqPage.tsx`; `content/data/legal.ts:1-4` (placeholders) | BUILD | Port the legal texts verbatim from the legacy pages and copy the PDF into `public/assets/`. FAQ and about must match the live product. Owner sign-off on the legal text. P14. |
| API-CNT-4 | Contact form `POST /api/send-email {name, email, subject ("[URGENT] "…), message (phone prefix)}` | `contact.tsx:262` | `ContactForm.tsx:25,49-51` (toast only, no call) | BUILD | Add `contact.send` to the Api and call it; errors inline. P14. |
| ROUTES §4.7 / §2 contacts | Phone `+212708282195`, WhatsApp, `mailto` (visible text `contact.cardnd@gmail.com`, link `contact@openlluna.com`) | `footer.tsx:204,212`; `booking-success.tsx:497`; `contact.tsx` | `content/data/support.ts:8-14` (`whatsapp: null`) | DECIDED | Decision 27. |
| API-CNT-1, API-CNT-2, F-05, IMG-2 | Blog list and post (`/api/blogs`, `/api/blogs/:id`): routes unmounted on the server → 404 | `bloglist.tsx:22,57`; `blogdetails.tsx:14,53,74`; `back/app.js:700-701` | `BlogPage.tsx`, `BlogPostPage.tsx` (mock posts) | SERVER | The backend must mount `blogRoutes` before the blog can show anything. Until then the pages show an empty state and are not linked (Decision 24). The mapper sanitises CMS HTML into paragraphs (`domain.ts:126-129`). |
| API-AGY-5, API-AGY-6, F-03 | Agency page `/pages/agency/:name`: `GET /api/agencies/name/:name` (staff only → 401 in production), then the cars by agency name | `agency.tsx:92,102,291`; `back/routes/agencyRoutes.js:17` | `AgencyPage.tsx` (mock) | DECIDED | The page uses the public `GET /api/agency/:agencyName` car list; the header shows the name from the URL (Decision 25). An orphan route: low priority. |
| ROUTES rows 22, 36, 38 (orphans) | Agency, blog and blog post routes have no inbound link | ROUTES §1 | `router.tsx:274-288` | DECIDED | Kept routable, not linked from the chrome (Decisions 24, 25). |

### 3.16 Global chrome

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| ROUTES §4.1 header | Logo → home; centred Véhicules/Expériences toggle; currency and language; account menu (guest: Se connecter, S'inscrire; signed in: name, Favoris, Profil, Avis, Mes réservations, Messages, Déconnexion); nothing below 768 px | `header.tsx:22-285` | `DesktopHeader.tsx`; `AccountMenu.tsx:44-131`; `UniverseSwitch.tsx`; `BottomNav.tsx`; `MobileTopBar.tsx` | DONE | The new shell has a mobile top bar and bottom bar; language and currency are reachable on mobile through the profile (`ProfilePage.tsx:55`). |
| API-AUTH-11 | Header partner status (`GET /api/client/auth/partner/status`, raw axios, refetched on every `client` change) → «Mode Agence» link | `header.tsx:62-67,170-196` | — | BUILD | One query per session; approved → «Mode Agence» external link (`target=_blank`). P13. |
| ROUTES §4.2, §4.3 | Header2: language dropdown hidden when scrolled for guests; HeaderActivities menu items in English («Profile», «My Reservations») | `header2.tsx:116-245`; `HeaderActivities.tsx:100-154` | one `DesktopHeader` for all routes | DROP | Variants and English strings not carried over (D27). |
| ROUTES §4.4 search events | `cardnd:open-search` listener (never dispatched), `cardnd:search-shrink` (no listener); dates shown `en-US` | `searchNav.tsx:220-306`; `CarCards.tsx:7` | `useScrollState.ts`; `lib/format.ts:26-47` (fr) | DROP | Dead events. Dates are French. |
| ROUTES §4.6 NavDropdown | One open menu at a time; closes on outside click, Escape (focus back), route change, item click | `NavDropdown.tsx` | `design-system/components/Popover/Popover.tsx`; `Sheet.tsx`; `lib/hooks/useEscape.ts`, `useFocusTrap.ts` | DONE | Overlays are owned by the shell (`app/state/overlays.tsx`). |
| ROUTES §4.7 footer | Desktop columns (search, home, about, partner, contact, terms, privacy, phone, mail, newsletter); bottom «© OPEN LLUNA», card icons, social links; mobile bar with English labels | `footer.tsx:47-290` | `src/app/shell/Footer.tsx:8-63` | DECIDED | Footer from the mockup (ROADMAP decision 10). Add About, FAQ, Privacy and Contact links and the newsletter (P11). The Open Lluna credit and English labels are dropped (Decision 27). |
| API-CNT-3 | Newsletter `POST /api/newsletter/add {email}`; 400 «Email already subscribed»; English toasts | `footer.tsx:47` | `queries/index.ts:228-229` (hook, no UI) | BUILD | Footer form with French messages. P11. |
| ROUTES §4.8 | Activity mini-footer: «© année CARDND — Tous droits réservés», CGU link | `ActivityMiniFooter.tsx:11` | shell footer (`router.tsx` handles) | DROP | Superseded by the shell footer. |
| L9, ROUTES §4.9 | App banner on iOS/Android (`appBannerDismissed`, 1 h TTL), English copy, store links | `AppBanner.tsx:22-47` | — | BUILD | French banner with the App Store / Play links; same key; 24 h (Decision 22). P11. |
| MK-01…MK-04, S1, API-AUTH-10 | Marketing consent modal: signed in, `marketingConsent !== true`, not shown this session; after 4 s; accept → `PATCH /api/client/auth/marketing-consent`; both outcomes set `marketing_modal_shown` | `home-one.tsx:118,484,494,756-762`; `MarketingConsentModal.tsx:23-214` | — | BUILD | Same trigger and key; accept refreshes the session. P11. **MK-01…04** are seed IDs whose individual wording is not in the audit; this row covers all four. |
| L7, L8, ROUTES §4.12 | Online-payment announcement (home) and activities announcement (`/activities`): up to 3 page loads each, 1.5 s delay; static `commission_only` copy; «−5 %» claim | `home-one.tsx:134-145`; `ActivityGrid.tsx:53-65`; `OnlinePaymentAnnouncementModal.tsx` | — | BUILD | Same keys and counts. The copy follows the live payment mode; no «−5 %» claim (ROADMAP decision 2, Decision 30). P11. |
| ROUTES §4.13 Progress | Circular scroll-to-top button; leaks a scroll listener per render | `progressbar.tsx` | — | DROP | UI noise and a leak. |
| ROUTES §4.14 ScrollToTop | Scroll to top on pathname change, not on query changes | `ScrollToTop.tsx` | `AppShell.tsx:48` (`ScrollRestoration`) | DONE | Same, plus restoration on Back. |
| ROUTES §4.15 Feature | `menu-opened` class from Redux, never set | `feature.tsx:30-32` | — | DROP | Dead code. |
| ROUTES §4.7 ToastContainer | One toast host in the footer; activity pages have none | `footer.tsx` | `RootLayout.tsx:158` (`ToastProvider`) | DONE | One host for every route. |

### 3.17 Analytics (Meta Pixel)

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| AN-02, STORAGE §3 base | Load `fbevents.js` and `fbq('init', id)` once, only on `cardnd.com` / `www.cardnd.com` with an id set | `metaPixel.ts:1-54`; `useMetaPixel.ts:10-13`; `index.tsx:46` | `vite-env.d.ts:9` (env declared, unused) | BUILD | Same host allow-list and env name. P9. |
| STORAGE §3 PageView | PageView on every path or query change, skipped for `/admin` and `/agency` | `useMetaPixel.ts:18-19` | — | BUILD | Router listener. P9. |
| AN-01 Search | `Search` on submit (city, dates, times default `12:00`) | `searchNav.tsx:335-345` | — | BUILD | On search sheet submit, with the real times. P9. |
| AN-01 ViewContent | `ViewContent` when the car loads (id, name, `pricePerDay`, MAD) | `listingDetails.tsx:1081-1091` | — | BUILD | Once per vehicle load. P9. |
| AN-01 InitiateCheckout | See CK-05 | `booking-detail.tsx:685` | — | BUILD | P9. |
| AN-01 Purchase, F-07 | `Purchase` value = total × 0.10 MAD with an event id; X-Meta-Event-Id/FBP/FBC headers on `POST /api/reservations` (unread by the server) | `booking-detail.tsx:1276-1301` | — | BUILD | Value = server total × 0.10, same event id in the headers, fired once (Decision 18). P9. |
| STORAGE §3 Lead | `Lead` after a partner request (event id not sent to the API) | `bacamepartner.tsx:212-216` | — | BUILD | On partner success. P9. |
| C1, C2 | `_fbc` from `fbclid`, `_fbp` if absent (2 years, `Path=/`) | `metaPixel.ts:85-101` | — | BUILD | Same names, format and attributes. P9. |
| STORAGE §3 debug log | Home logs the pixel id to the console | `home-one.tsx:174-179` | — | DROP | Debug noise. |

### 3.18 SEO

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| SEO-01…SEO-03, ROUTES §5 per route | Helmet title, description, canonical, robots, OG, `html lang` per page (home FR keys; results and vehicle pages in English; activities FR) | `Seo.tsx:20`; `home-one.tsx:502-531`; `listing-grid.tsx:703-713`; `listingDetails.tsx:1187-1211`; `ActivitySEO.tsx:26-179` | `index.html:7-8` (one static title and description) | BUILD | Per-route head: French titles and descriptions, canonical = the real path, OG image (Decision 19). P10. |
| ROUTES §5 robots | Results `noindex,follow` with dates or filters; activity checkout/success `noindex`; account, auth and booking pages have none | `listing-grid.tsx:703-713`; ROUTES §5 | — | BUILD | `noindex` on results with dates or filters, checkout, success, account and auth pages. P10. |
| ROUTES §5 JSON-LD | Organization, WebSite + SearchAction (to a non-existent URL), ItemList, BreadcrumbList, Product + Offer (MAD), TouristAttraction + Offer + AggregateRating | `home-one.tsx:502-531`; `listing-grid.tsx`; `listingDetails.tsx`; `ActivitySEO.tsx` | — | BUILD | Same types; SearchAction targets `/listings/listing-grid?city={query}`. P10. |
| ROUTES §5 hreflang, aboutUs canonical | hreflang to `/fr/`, `/ar/`, `/en/` (not routes); aboutUs canonical `/aboutUs` (wrong) | `home-one.tsx`; `aboutus.tsx:29-33` | — | DROP | Bugs: no hreflang (one URL per page), correct canonicals. |
| ROUTES row 73-74, API-BLD-1, API-BLD-2, F-12 | `sitemap.xml` from `postbuild` (calls production; `/api/cars/sitemap` → 401); `robots.txt` disallows paths that do not exist; SPA routes redirect to themselves | `generate-sitemap.mjs:6-99`; `router.tsx:166-167`; `public/robots.txt` | `public/` (only `favicon.png`) | BUILD | Static `robots.txt` with real paths; sitemap from a script run on purpose, not in `npm run build`: activities from `/api/client/activities/sitemap`, cars from the public `/api/client/cars` (Decision 19). P10. |
| AC-05c canonical | Canonical activity URL `/activities/:city/:slug/:publicId` | `activityRouteUtils.ts:20-21` | `paths.ts:24` | BUILD | Covered by the API-ACT-2/3 row. P10. |

### 3.19 i18n and currency

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| STORAGE §6 language | French by default, English translations, not persisted; one English render on boot; `index.html lang="en"` | `LanguageContext.tsx:17-27` | `preferences.tsx:19-31` (`cardnd.lang`); `PreferencesPopover.tsx:8-11` (fr, en, ar); `index.html:2` (`lang="fr"`) | BUILD | The UI is French only today. Build English translations for every page; hide Arabic until it is translated (Decision 20). P12. |
| I18N-01, D27 | English strings inside legacy logic (errors, «Vehicle not found», «Required», en-US dates, `${n} MAD`) | LOGIC D27 | CONVENTIONS §7; `lib/format.ts` | DONE | All new UI text is French and money goes through `formatMoney`. |
| API-FX-1, L5 | Rates `GET /api/currency/rates` once per load; selection in `selectedCurrency`; effective currency falls back to MAD when a rate is missing | `CurrencyContext.tsx:65-95` | `preferences.tsx:20-36`; `domain.ts:23-24` (rates in `PlatformConfig`) | WIRE | Rates from FX-1 (not the config). Effective currency = MAD when the chosen rate is null. Read legacy `selectedCurrency` once (L5). |
| CUR-01 | Checkout posts `currency` = effective currency (and puts it in `payloadKey`); cart resume posts the selected currency | `booking-detail.tsx:758-770`; `reservationsHistory.tsx:559` | `PaymentSection.tsx:122-126`; `ExperienceCheckoutPage.tsx:309-312` («débit en MAD») | BUILD | Post the effective currency everywhere (resume too). Fix the copy: the card is charged in the chosen currency at the server's rate (risk 2, Decision 9). P3. |
| PR-13 (charged amounts) | Formats: MAD 0 dp, EUR/USD 2 dp | `currencyFormat.ts:21-61` | `lib/format.ts:14-23` (0 dp for all) | DECIDED | Display prices stay rounded. Charged amounts in EUR/USD (quote `converted`, intent amount) show 2 decimals (Decision 9). |
| ROUTES §4.7 footer currency | Footer shows a hard-coded «MAD» | `footer.tsx` | `Footer.tsx:59` («Prix en MAD») | DECIDED | Kept: MAD is the reference currency of every price (Decision 9). |

### 3.20 Storage keys

| ID | Key | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| L1 | `jwt_token` (raw string) | `authService.ts:96-99`; `jwt.ts:2` | — (`storage.ts` only reads `cardnd.*` JSON) | WIRE | **Must** be read and written as a raw string under the same name, so signed-in users stay signed in. Used for `Authorization` and the socket `auth.token`. Needs raw accessors in `services/storage.ts`. |
| L2 | `auth_client` (JSON client, merged on refresh) | `authService.ts:104-118`; `AuthContext.tsx:71,133` | — | WIRE | Same name and shape (`clientId` = `_id`). Read at boot with L1. |
| L3 | `client` (legacy PII, never written, only removed by `storeUser`) | `authService.ts:105` | — | DROP | Removed at boot and at logout. |
| L4 | `user` (read by the chat socket, never written) | `useClientChat.ts:40` | — | DROP | Never read (F-14). |
| L5 | `selectedCurrency` (`MAD`\|`EUR`\|`USD`) | `CurrencyContext.tsx:65,95` | `preferences.tsx:20,34` (`cardnd.currency`) | WIRE | If `cardnd.currency` is absent, read `selectedCurrency` once and coerce; then keep the new key (Decision 21). |
| L6 | `draftReservation` (vehicle, dates, totals, name, e-mail, phone, licence and passport numbers) | `ReservationContext.tsx:78-108` | — | DROP | Removed at boot: it holds PII and survives logout (STORAGE risk 1). |
| L7 | `cardnd_payment_popup_count` | `home-one.tsx:137-142` | — | BUILD | Same key with the announcement (P11). |
| L8 | `cardnd_activities_popup_count` | `ActivityGrid.tsx:56-61` | — | BUILD | Same key (P11). |
| L9 | `appBannerDismissed` (epoch ms) | `AppBanner.tsx:22-36` | — | BUILD | Same key, 24 h (P11, Decision 22). |
| L10 | `activity-eligibility:${JSON.stringify([activityId, optionId, enabled, date, participantCount])}` → request id | `ActivityEligibilityRequest.tsx:14-32` | — | BUILD | Same key format and object shape so pending requests resume (P6). |
| S1 | `marketing_modal_shown` (session) | `home-one.tsx:118,484,494` | — | BUILD | Same key (P11). |
| S2 | `cardnd:lsHint:${id}` (session) | `listingDetails.tsx:501,513` | — | DROP | Popup replaced by the meter (AV-10). |
| S3 | `rating_modal_shown_${clientId}` (session) | `useCompletedReservationCheck.ts:25,61` | — | BUILD | Same key (P5). |
| S4 | `act-booking-${id}` (session) | `ActivityBookingSuccess.tsx:84,97` | — | DROP | Replaced by the server fetch; the legacy crash on a corrupt value goes too. |
| C1, C2 | `_fbc`, `_fbp` cookies | `metaPixel.ts:85-101` | — | BUILD | See §3.17 (P9). |
| new | `cardnd.lang`, `cardnd.currency`, `cardnd.vehicleSearch` (JSON, guarded) | — | `storage.ts:5-21`; `preferences.tsx:19-34`; `vehicleSearch.tsx:25-28` | DONE | New keys; every access is in try/catch (fixes STORAGE §1.5). |
| STORAGE §4.2 | `rv_ui_override` (planned toggle of the old refactor, never in `src/`) | STORAGE §1.4 | — | DROP | Not applicable to a separate app. |
| STORAGE §2 logout matrix | Each logout path clears different keys (partner form keeps the session) | `authService.ts:89-92`; `bacamepartner.tsx:175` | — | WIRE | Every logout path clears L1 and L2 (and L3). Other keys are kept, as in legacy. |

### 3.21 Routes, URLs and infrastructure

| ID | Behaviour | Legacy source | New app | Status | Action / note |
|---|---|---|---|---|---|
| ROUTES §1 (28 LIVE patterns) | Every live URL keeps its path | `router.tsx`, `router.link.tsx` | `src/app/paths.ts:7-35`; `router.tsx:18-296`; `paths.test.ts` | DONE | Same paths (ROADMAP §1). |
| ROUTES row 5 | Catch-all `*` → `/` (also `/index`, `/user/reservations` from activity e-mails) | `router.link.tsx:85-88` | `router.tsx:289-293` (404 page) | DECIDED | 404 page (ROADMAP decision 9) plus explicit redirects `/index` → `/` and `/user/reservations` → `/user/reservationsHistory` (Decision 26). P15. |
| ROUTES rows 2-4, 24-35, 37, 41, 44-64, 69-72; D-R1, D-R3 | 42 DEAD registrations (template demos, shadowed duplicates, test pages, error pages) | ROUTES §1 | — | DROP | Not rebuilt (ROADMAP §1). |
| D-R2 | Agency page path and layout | ROUTES §7 | `router.tsx:284-288` | DECIDED | Decision 25. |
| ROUTES §3 vehicle keys | Vehicle page also reads legacy `pickup` / `return` | `listingDetails.tsx:206-327` | `paths.ts:69-85` | BUILD | Aliases in P15. |
| ROUTES §3 results keys | `type=bikes`, `transmission=Manual\|Automatic` | `listing-grid.tsx:44-54` | `paths.ts:78`; `resultsParams.ts:40-56` | BUILD | Aliases in P15. |
| ROUTES §3 expCheckout keys | `date`, `time`, `pax`, `opt` (router state wins) | `ActivityBookingCheckout.tsx:42-77` | `selection.ts:17` (`date`, `pack`, `adults`, `children`, `options`) | BUILD | Accept the legacy keys as aliases (P15). |
| STORAGE §4.1 env | `REACT_APP_BASE_URL`, `_GOOGLE_CLIENT_ID`, `_META_PIXEL_ID`, `_ACTIVITIES_ENABLED`, `_ACTIVITY_CATEGORIES` | `config.js:1`; `index.tsx:35`; `metaPixel.ts:1`; `featureFlags.ts:19,31` | `vite.config.ts:9` (`envPrefix` includes `REACT_APP_`); `vite-env.d.ts:4-9` | DONE | The DigitalOcean build variables carry over. `_ACTIVITY_CATEGORIES` is no longer needed (Decision 29). |
| IMG-1, IMG-2, IMG-5 | Image URLs: `${BASE}/api${path}`, `${BASE}/api/uploads/${file}`, activity `${BASE}/${url}` | API.md §1.14 | `domain.ts:91-92` (`image`, ready URLs) | WIRE | The mapper builds absolute URLs exactly as the legacy builders do (API-R7). IMG-3 and IMG-4 are in §3.4 and §3.11. |
| API-DEAD-1…5, API-PAY-3, API-PAY-4, API-RES-9, F-11 | Calls from dead pages (`booking-checkout`, `listing-list`, `oldBooking-payment`, `payment-test`, `userbookings`); unauthenticated `create-intent` | API.md §1.12; `payment-test.tsx:97,118`; `userbookings.tsx:38` | — | DROP | Dead code. F-11 (create-intent has no auth, `back/routes/paymentRoutes.js:14`) is a backend security item for the owner. |
| STORAGE §5 third parties, §5.1 CSP | Stripe, Google OAuth, Leaflet, Socket.IO, Meta, Google Fonts; draft CSP | STORAGE §5 | `src/assets/fonts/*` (self-hosted) | DECIDED | Fonts are self-hosted; Leaflet is not used (§3.4). Apply the CSP draft minus Leaflet, Carto and Google Fonts at launch (P10). |
| API §5 StrictMode duplicates | Dev double-invocation of effects | `index.tsx:31` | `main.tsx:194-198` (StrictMode) | DONE | React Query dedupes; no effect-based fetching. |

---

## 4. Work list for the next wave

Sizes: **S** ≤ 2 dev-days, **M** 3–5, **L** 6–10. WIRE rows are the wiring engineer's checklist (§3, Appendix A). The packages below hold every BUILD row.

| # | Package | Size | Covers | Acceptance criteria |
|---|---|---|---|---|
| P1 | **Vehicle reserve flow**: time-confirm sheet with the 2 h extra-day rule, sign-in sheet before reserving with resume, availability check, alternatives sheet, minimum stay, today's slots | M | AV-02, AV-03, AV-04, AV-08, CK-03 | Réserver opens the time-confirm sheet (dates, times, billable days, the 2 h note). A guest gets a sign-in sheet (Google + e-mail) and lands on checkout after signing in, without re-entering anything. Unavailable dates open the alternatives sheet (API-VEH-18) with a results link. A stay shorter than `max(platform, vehicle)` min is blocked with «Minimum N jours». Past slots are disabled for today. The checkout guest box is gone. |
| P2 | **Guest «Estimation» port** with parity tests | M | PR-05, PR-11 (guest), F2/D22, PR-01 edge | `services/http` exposes `estimateVehicleQuote()` porting `rentalDaysForPricing`, `pickLongStayDiscount`, the bike tier pick, the delivery-fee order and the ceil of the total. A Vitest suite runs the same fixtures through the port and through the backend functions (`back/utiles/rentalDays.js` and copies of the pure branches of `back/controllers/reservationController.js:49-229,326-341`), including LOGIC §2.1 cases 1–17, under `TZ=Africa/Casablanca` and UTC. Every guest amount is labelled «Estimation»; a signed-in user never sees an estimate. |
| P3 | **Checkout completion**: country, international phone, licence enum, coupon apply, currency wording | M | CK-01, CK-01b, CK-01d, PR-10, CUR-01 | A Moroccan or foreign driver can submit (dial code + digits, country default Maroc). Licence values reach the server as the legacy enum. «Appliquer» validates through API-CPN-1 and shows label/%, or the server error, in French. The effective currency is posted on create and resume. No screen says the card is charged in MAD when another currency is chosen. |
| P4 | **Stripe payment step** (vehicles; reused by P5 and P6) | L | PAY-04, PAY-05, PAY-06, PAY-07, PAY-09, PAY-10, F7 | «Pré-autoriser» creates the reservation, then a sheet mounts the Stripe PaymentElement with the `clientSecret` (key from `GET /api/payments/config`, memoised per key). `succeeded`/`requires_capture` → finalize → confirmation. Closing and paying again with unchanged inputs reuses the intent; changed inputs abandon the old reservation first. A 503/502 body's reservation id is abandoned before the next attempt. zeroFee goes straight to the confirmation. Leaving with an unpaid intent asks for confirmation. Tested with Stripe test cards (success, 3DS, decline). |
| P5 | **Trip actions**: extend, cancel with refund tiers, rate, vouchers, cart resume, rating prompt | L | AV-07, PAY-11, TR-03 (vehicle and activity), TR-04, TR-06, API-RAT-4, API-ACT-14, API-STA-5/RAT-7 | Cancel shows the server preview (`cancel-preview`) amount, the 5 server reasons, a note ≤ 500, the 24/48 h questions, then the outcome. Activities cancel from a sheet. Extension posts a local date, time and reason and shows «Prolongation demandée». The rating sheet sends 5 criteria plus a required comment (vehicle or activity set). Voucher PDFs download for confirmed/completed trips. «Reprendre» calls resume-payment and opens the P4 sheet; every server error code has a French message; expired carts show only «Retirer». The home prompt opens once per tab per client. |
| P6 | **Experience booking**: slots and times, options and bounds, eligibility, pickup picker, checkout fields, payment, tickets, favourites | L | AC-01b, AC-01c, AC-04, AC-05, AC-06…AC-10 (verify), API-ACT-5/6, API-ACT-11, API-ACT-15, pickup, API-WL-13…16, L10, F8 | A user can book a real activity end to end: choose an option, a date with open slots and a start time, adults/children/infants within the option bounds, add-ons, a pickup point when required, answers, waiver, vehicle allocation. The eligibility request survives a reload through the same storage key. The quote is the server's; pay uses the P4 sheet and reuses the intent after closing. The success page offers the PDF voucher and ticket resend. Experience cards and the detail page have a heart. The legacy tests for AC-06…AC-10 are read and any missing rule is added. |
| P7 | **Google sign-in** | S | AU-05, API-AUTH-3 | The Google button (Google Identity Services, `REACT_APP_GOOGLE_CLIENT_ID`) returns a credential, `auth.google(credential)` stores L1/L2, and `INVALID_GOOGLE_TOKEN` / `ACCOUNT_CONFLICT` show French errors. It works on the login, register and P1 sheets. |
| P8 | **Chat socket and support bot** | L | API-CHT-1, API-CHT-2, API-CHT-8, API-CHT-9, socket (API §3), CH-01/02 links, TR-07 agency link | One Socket.IO connection after sign-in (rebuilt on login/logout, re-joins rooms on reconnect). New messages, typing and conversation updates appear live; polling stops. The support thread is created on the first message. Bot buttons and the resolved-thread rating work. Older messages load by 50. A closed agency thread cannot be written to. A toast announces a new message outside the messages page. |
| P9 | **Meta Pixel** | S | AN-01, AN-02, CK-05, C1, C2, Lead, PageView, Search, ViewContent, Purchase | No pixel off `cardnd.com`. PageView on every route change except `/admin`, `/agency`. Search, ViewContent, InitiateCheckout (valid submit), Purchase (authorised or zeroFee, once, value = server total × 0.10 MAD, same event id as the X-Meta headers), Lead (partner). `_fbc`/`_fbp` written as legacy. |
| P10 | **SEO** | M | SEO-01…03, robots, JSON-LD, sitemap/robots files, canonical activity URLs, API-ACT-2/3, CSP | Each route sets a French title, description, canonical and OG tags; private pages are `noindex`. JSON-LD as listed in §3.18. `public/robots.txt` and a sitemap script (not in `build`) exist; the sitemap includes the 4 category slugs, the 6 city URLs, cars and activities. Activity links use `/activities/:city/:slug/:publicId`; the legacy path redirects. |
| P11 | **Newsletter, app banner, marketing consent, payment announcement, footer links** | M | API-CNT-3, L7, L8, L9, S1, MK-01…04, API-AUTH-10 | Footer newsletter with French messages; About, FAQ, Privacy, Contact links. App banner on mobile with store links, dismissed for 24 h under `appBannerDismissed`. Consent modal with the legacy trigger and session key. Announcements at most 3 times under the legacy keys, with copy that matches the live payment mode. |
| P12 | **English translations** | L | STORAGE §6 language | Every page and message exists in fr and en; the choice persists; `html lang` follows; Arabic is hidden. No hard-coded French strings outside the message catalogues. |
| P13 | **Account: profile edit, my reviews, partner status** | M | API-AUTH-5/8, API-AUTH-11, API-AUTH-12, API-RAT-6/8 | Profile changes are saved (picture upload/removal included). «Mes avis» lists and deletes the client's reviews. Approved partners see «Mode Agence» (external `dashboardUrl`) in the header and profile instead of «Devenir partenaire». |
| P14 | **Content port and contact form** | M | ROUTES rows 12/13/21/23, API-CNT-4, confirmation WhatsApp link | Terms, privacy, about and FAQ carry the legacy text (owner signs off the legal text); the terms PDF is downloadable. The contact form posts to `/api/send-email`. The support phone, WhatsApp and e-mail of Decision 27 appear on contact, confirmation and profile. |
| P15 | **Results paging and legacy URL compatibility** | S | results paging, ROUTES §3 aliases, `/activities` query, redirects, category slugs | Results load page by page («Voir plus»). Old URLs keep working: `type=bikes`, `transmission=Manual\|Automatic`, `pickup`/`return`, `redirectTo`, activity `time`/`pax`/`opt`, `/activities?city&date&categoryId`, the sitemap category slugs, `/index`, `/user/reservations`. A test lists every legacy URL example in ROUTES §3 and checks where it lands. |

Suggested order: P1–P4 (money path) and P7 first, then P5, P6, P15, P10, P9, P11, P13, P14, P8, P12.

---

## 5. Decisions made

Each decision applies the defaults set for this inventory. The server is the source of truth for every price and every availability answer. Legacy bugs are fixed, dead code is dropped, and anything that changes what a customer pays keeps the server's behaviour.

1. **Server is the source of truth.** Every price of record comes from `POST /api/reservations/quote` or the experience quote, and every availability answer from check-availability. The front never computes an amount that is charged or posted as the price.
2. **Guests see an «Estimation».** Because the quote requires auth (F2, `back/routes/reservationRoutes.js:66`), guests get a labelled «Estimation» from a front-end port of the server pricing function, tested for parity against the backend code (P2). Signed-in users get the server quote in both payment modes (D4 widened). Known limit: campaign intervals and matrix year overrides are server-only, so a stay that crosses a campaign boundary can differ until sign-in.
3. **Sign-in before checkout.** As in legacy (CK-03, `AuthGate allowGuest={false}`): sign-in happens in a sheet on the vehicle page, then the reserve flow resumes. The checkout guest box is removed. Reasons: the amount charged must be the server quote (auth only), and abandon, resume and trips need a client token.
4. **Extra-day rule is the server's 2 h rule** (≥ 120 min, `back/utiles/rentalDays.js:14,34`) on every screen. The legacy 60-minute rule (F12) is not reproduced.
5. **Legacy bugs are fixed, not reproduced:** F1 (coupon compounding), F3/D20 (UTC dates), F4/F9/D28 (bike endpoint, one `kind`), F5/F6/D23/D1e (two totals, per-day ceil), F7 (orphan on 503), F8 (dropped clientSecret), F10/D19 (delivery folded in the total), F11/F-06 (`freeDelivery`), F16 (open redirect), F-01 (reset `code`), F-04 (long-stay source), F-09 (resume codes), H12 (5.00 with no review), the `[object Object]` car label and the `&apos;` label. The LOGIC §3.1 "pin it, do not fix it" notes belonged to the old parity refactor and do not bind this rebuild.
6. **Dates are local `yyyy-MM-dd`** everywhere (`lib/clock.ts:60`); tests run under `TZ=Africa/Casablanca` and UTC. The refund preview keeps the server's UTC reading of the pickup time (H16) so the shown tiers match the server.
7. **Coupon.** «Appliquer» validates with `GET /api/coupons/check` and shows the label and percentage. The exact discount is the server's (`back/controllers/reservationController.js:586-590`) and is shown from the payment intent amount in the card step. Nothing is ever subtracted from a stored total. Backend request: accept `couponCode` in `/quote` so the checkout can show the exact total earlier.
8. **Stripe in two steps.** «Pré-autoriser» creates the reservation (`POST /api/reservations`), then the PaymentElement opens in a sheet with that intent's `clientSecret`. This keeps the server flow exactly (the amount on the card form is the intent amount) and keeps intent reuse and abandon simple. Reuse key = vehicle, dates, times, rental type, delivery address, coupon, currency. A 503/502 orphan is recorded and abandoned. The leave guard is armed only while an unpaid intent exists.
9. **Currency.** Prices are MAD numbers; display conversion uses `GET /api/currency/rates`. The online charge is made in the effective currency, as the server does: the quote's `converted` block and the intent amount are shown, with 2 decimals for EUR/USD. The "débit en MAD" wording is corrected. The footer's «Prix en MAD» stays (reference currency).
10. **No checkout edit modal.** «Modifier» returns to the vehicle page, which re-checks availability and re-quotes.
11. **Long-stay.** The platform `longStayDiscounts` drive the meter (hidden when disabled). The per-vehicle popup and its session key are dropped.
12. **`/api/seasonal-pricing` is not used.** The server does not price with it (D1f); the calendar underline goes with it.
13. **Agency identity is hidden before confirmation**, as in the validated design: the request goes to the partner agencies and the first that confirms is assigned. Agency rules (API-AGY-2) are shown.
14. **Reviews.** The vehicle page shows the average and count only. Rating happens in Trips after a completed rental, with the 5 server criteria and a comment (the server requires it). The vehicle-page rating form is dropped.
15. **Trips.** Tabs «À venir · Terminées · À payer» (ROADMAP decision 8), no client-side paging. Carts resume through `resume-payment`, not by rebooking. Extensions show no front price: the server prices them and the agency confirms.
16. **Cancellation.** The refund shown is the server's `GET /api/reservations/:id/cancel-preview`; reasons are the server's five; the 24/48 h questions use the start date plus the pickup time. Activities cancel from a sheet. Cancel is offered for every non-terminal trip before its start day.
17. **Chat.** No floating bubble: the messages page, unread badges and a toast on new messages. «Messages» is always in the menu. One socket.
18. **Pixel moments.** InitiateCheckout fires once per valid «Pré-autoriser». Purchase fires once per reservation when the card is authorised (or a zero-fee booking is created), value = server total × 0.10 in MAD, with the same event id in the `X-Meta-*` headers. Other events are unchanged. This does change event counts against the legacy site; the owner should expect it in Meta reports.
19. **SEO.** French titles and descriptions on every page (the vehicle and results pages were English), canonical = the real path, no hreflang, `noindex` on private pages, `robots.txt` with real paths. The sitemap is generated by an explicit script, never during `npm run build` (F-12); cars come from the public `/api/client/cars`.
20. **Languages.** French and English, with English translations built in P12. Arabic is hidden until translated (the legacy site never had it). The choice is persisted (`cardnd.lang`).
21. **Storage.** `jwt_token` (raw) and `auth_client` (JSON) are read and written under their legacy names, so no one is signed out at the switch. `selectedCurrency` is read once as a fallback. `draftReservation` and `client` are deleted at boot. The popup, banner, consent, rating-prompt and eligibility keys keep their legacy names, so users do not see things again.
22. **App banner** stays dismissed for 24 h. The legacy constant is named `oneDayInMs` but holds 1 h; the name shows the intent.
23. **Partner types.** Cars → `cars`, motos → `bikes`. «Activités» is hidden until the backend accepts it (enum `cars|bikes|both`).
24. **Blog.** Routes stay, wired to `/api/blogs`, with an empty state and no navigation link until the backend mounts `blogRoutes` (`back/app.js:700-701`).
25. **Agency page.** It uses the public `GET /api/agency/:agencyName` car list, with the name from the URL. The staff-only endpoint (F-03) is not called. Low priority: the route has no inbound link.
26. **Unknown URLs** show the 404 page (ROADMAP decision 9). Two explicit redirects keep old links working: `/index` → `/` and `/user/reservations` → `/user/reservationsHistory` (activity e-mails).
27. **Support contacts.** Phone and WhatsApp +212 708 282 195 (the number on the legacy footer and success page) and e-mail contact@cardnd.com. The Open Lluna credit and `contact@openlluna.com` are not carried. *Owner to confirm both at sign-off.*
28. **Consent boxes start unticked:** terms at checkout and marketing at sign-up (ROADMAP decision 1, D32).
29. **Experiences.** New URL keys with legacy aliases; categories always visible (`/api/categories?type=activities`); the vehicle cross-sell is the design's static card.
30. **Payment announcement copy follows the live payment mode.** The legacy copy described `commission_only` even under `full`. No «−5 %» claim.
31. **Confirmation polling** every 10 s while the booking is pending and the page is open (2 s in the mock is too aggressive for production).
32. **Results filters.** The validated set: category, transmission, free delivery, sort. Seats, fuel and the price range are not carried. Free delivery is sent as `freeDelivery=true`.
33. **Licence seniority.** Four options (ROADMAP decision 4) mapped to the server enum: `lt2`→`less_than_2_years` (blocked), `2`→`2_to_4_years`, `5`/`10`→`5_years_plus`.
34. **International phone.** A dial-code select plus local digits; the Moroccan format check applies to +212 only.
35. **Profile spoken languages** (API-AUTH-9) are not editable in this wave; the data stays on the server.
36. **Activities kill switch.** The server's `activitiesEnabled` AND the build flag `REACT_APP_ACTIVITIES_ENABLED !== 'false'`.
37. **Default search.** Start in 21 days, 4 days, 10:00 → 10:00, Marrakech (`app/state/defaults.ts:100-111`), instead of now + 1 h unrounded (H1). Times move in 30-minute steps.
38. **No native dialogs.** Every `alert()` and `window.confirm()` of the legacy site (H9) becomes a sheet, an inline error or a toast in French.

---

## Appendix A. Api and domain changes the wiring needs

| Where | Change | Rows |
|---|---|---|
| `vehicles.availability` | add `pickupTime`, `returnTime`; drop `conflict` (the server returns only `available`, `availableCount`, `blackout`) | AV-01 |
| `Vehicle` | add `tiers[]`, `agencyId`, `minRentalDays`; drop `unavailable` (no public source of booked days: `/api/admin/availability-preview` is staff only) | PR-07, AV-03, BookingCard calendar |
| `Quote` | add `source: 'server' \| 'estimate'`, `deliveryFee`, `platformFee`, `converted?` | PR-11, Decision 2 |
| `PlatformConfig` | add `minRentalDays`, `longStay.enabled`; rates move to FX-1 | API-CFG-1/2, API-FX-1 |
| `bookings.createVehicle` | return `{ booking, payment: {clientSecret, intentId, amount, currency, zeroFee} }`; input adds `country`, dial-coded phone, licence enum | API-RES-2, P3, P4 |
| `bookings.createExperience` | input adds slot, start time, infants, answers, waiver, allocation, physical details, pickup, grant, contact; returns the payment | AC-01c |
| `bookings` | add `resumeCart(id, currency)`, `abandon(id)`, `cancelPreview(id)`, `cancel(id, {reason, note, alertAnswers})`, `requestExtension(id, …)`, `voucherPdf(id, kind)`, `rate(id, kind, scores, comment)`, `resendTickets(id)` | P4, P5, P6 |
| `auth` | `google(credential)`; `forgotPassword(email)` returns `clientId`; `resetPassword(clientId, code, password)` | AU-05, AU-08 |
| `favourites.toggle` | `(id, kind)` | API-WL-* |
| new groups | `coupons.check(code)`, `contact.send(…)`, `profile.update(…)`, `ratings.list/delete`, `partner.status()`, `experiences.slots(id)`, `eligibility.request/get`, `messages.createSupport/botResponse/rate/older` | §3 BUILD rows |
| `PartnerLead` | add `zone?`, `avatar?: File` | API-AGY-7 |
| `services/storage.ts` | raw (non-JSON, unprefixed) accessors for L1, L2, L5 and the legacy UI keys | §3.20 |

## Appendix B. Other audit IDs, cross-referenced

**LOGIC §4 D-register** (status of each proposal in the rebuild):
D1a → PR-02 (DROP). D1b, D1d → §3.3 SERVER row (tier on billable days, bikes included). D1c → PR-04 (WIRE). D1e → PR-03 (DROP). D1f → PR-06 (DROP). D1g → AV-03 (BUILD) and the §3.2 SERVER row. D1h → §3.3 SERVER row. D4 → Decision 2. D6 → §3.3 SERVER row and Decision 7. D18 → PR-10 (DROP by design). D19 → PR-09 (DROP by design). D20 → F3 (DONE). D21 → PR-17 (DROP). D22 → Decision 2. D23 → PR-15 (DROP). D25 → PAY-07 (BUILD). D26 → AC-01c (BUILD; fix, not parity). D27 → I18N-01 (DONE). D28 → AV-06b (DECIDED). D29 → AU-03 (DONE). D30 → F11 (WIRE; fix, not parity). D31 → Decision 18. D32 → Decision 28. D33 → F18 (DROP).

**LOGIC §5 hidden rules:**
H1 → Decision 37. H2 → §3.5 (DECIDED). H3 (`new Date('yyyy-MM-dd')` UTC parse) → DONE (`parseISO` local, `lib/format.ts`). H4 (rounding mix) → DROP (server amounts). H5 (`|| 0` fallbacks) → WIRE (the mapper defaults missing numbers to 0, as the server does). H6 (`parseInt` of times) → DONE (`lib/rental.ts:10-13`). H7 → §3.5 (DONE). H8 (250 ms activity debounce) → AC-01 (WIRE). H9 → Decision 38. H10 → AV-08. H11 → CK-04. H12, H13 → §3.4. H14 → §3.4 (DROP). H15 (auth closure captures old dates) → P1 (the sheet resumes with the current search). H16 → Decision 6. H17 → §3.8. H18 → PAY-09. H19 → §3.6. H20 → AV-02.

**LOGIC §7 stop-and-report:** S1 → moot (PR-06 dropped). S2 (react-datepicker time of day) → moot (the extension sheet sends a local date). S3 (do agencies carry `longStayDiscounts`?) → moot (platform config is the source). S4 (spec ≠ code) → for the owner; no impact on this app.

**API.md findings and notes:** F-01 → AU-08. F-02 → PR-11. F-03 → §3.15. F-04 → PR-04. F-05 → §3.15 (SERVER). F-06 → §3.1. F-07 → §3.17. F-08 → API-RES-2. F-09 → PAY-11. F-10 → AV-06. F-11 → §3.21. F-12 → §3.18. F-14 → §3.12. F-20 → §3.9. F-22 → §3.4/§3.8. F-23 → AC-01. F-25 → AU-06. F-26 → AU-02. F-27 → §3.13 SERVER row.

**SERVER rows** are in §3 (filter the Status column): min stay and blackout (§3.2), total overwrite, long-stay tier, delivery fee and coupon formula (§3.3), capture on agency acceptance and the 30-minute cart sweep (§3.6), cancel and resume/hide rules (§3.8), eligibility gate and activity booking checks (§3.13), blog routes (§3.15).

## Appendix C. New-app placeholders that must not ship

| File | What it does today | Resolved by |
|---|---|---|
| `src/features/booking/components/checkout/PaymentSection.tsx:85-93` | Stripe placeholder block | P4 |
| `src/features/experiences/pages/ExperienceCheckoutPage.tsx:297-307` (Stripe block) | Stripe placeholder block | P6 |
| `src/features/account/components/trips/TripCard.tsx:89-92` | «Prolonger» shows a toast | P5 |
| `src/features/account/components/profile/EditProfileSheet.tsx:37` | «Enregistrer» saves nothing | P13 |
| `src/features/account/pages/ProfilePage.tsx:140` | Notification settings toast | Remove the row (no legacy behaviour) |
| `src/features/content/components/ContactForm.tsx:25,51` | «Message envoyé» without a request | P14 |
| `src/features/content/data/legal.ts:1-4` | Legal sections are placeholders | P14 |
| `src/features/content/data/support.ts:8` | WhatsApp number `null` | Decision 27 |
| `src/features/account/components/profile/SecuritySheet.tsx:29` | Says «Lien envoyé» (the server sends a code) | AU-08 wiring |
| `src/services/mock/mockApi.ts` | Mock numbers (illustrative) | Phase 4 http |
