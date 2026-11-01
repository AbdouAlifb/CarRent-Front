# LOGIC audit — Phase 0 (`P0-LOGIC`)

**Auditor:** `rv-logic-auditor` · **Date:** 2026-10-23 · **Branch:** `redesign/route-vive` @ `bfaa143` (src identical to `ff332dd`) · **Read-only on code.**

This file extends `01-rules/LOGIC-INVARIANTS.md`. Once the orchestrator accepts it, it is binding. Every seed ID appears in §1, either **confirmed** (✔), **corrected** (✎) or **confirmed with a caveat** (⚠). New IDs continue the seed families. New discrepancies are proposed as **D18–D33** in §4. They are proposals only: nothing here has been fixed.

All paths are under `src/` unless prefixed `back/` (`CarRent-back/`). Line numbers are for the files as they are at this commit.

**Timezone convention used below.** "Local midnight" means `new Date(y, m, d)` in the browser's zone. The production audience is in `Africa/Casablanca` (UTC+1, or UTC+0 during Ramadan). In UTC+1, local midnight is `23:00Z` of the **previous** UTC day, so `toISOString().slice(0,10)` returns the previous date. Several rules below depend on this. **Phase 1 tests must pin `TZ=Africa/Casablanca`** (plus one run at `TZ=UTC`) or they will pass on a UTC CI runner and hide the shifts.

---

## 0. Findings summary (read this first)

| # | Finding | Severity | Where | Proposed |
|---|---|---|---|---|
| F1 | **Coupon compounds on every retry.** `handleConfirmAndPay` writes `totalPrice: finalSubtotal` back into `ReservationContext`. On the next render `rawSubtotal` is already discounted, and the coupon is taken again. The displayed total drops on each click, `payloadKey.total` changes, so the old reservation is abandoned and a **new reservation is created on every retry** after closing the Stripe modal. | **H** (money display + duplicate reservations) | `booking-detail.tsx:561-585, 710-716, 758-786, 1178-1181` | D18 |
| F2 | **`POST /api/reservations/quote` is NOT guest-OK.** The route uses `authMiddleware`, which returns 401 with no Bearer token. D1's premise ("guest-OK, read-only") is false. A guest under `commission_only` can never pay (quote stays null, button disabled forever). | **H** (D1 design) | `back/routes/reservationRoutes.js:66`, `back/middleware/authMiddleware.js:5-11` | D22 |
| F3 | **UTC date shifts (`toISOString`) in four places:** (a) the checkout edit-modal availability check, (b) the "view full page" link back to the vehicle, (c) the extension request date, (d) activity `todayISO()` / next-scheduled-date. In Morocco each sends or shows the **previous day**. | **H** (a, c), M (b, d) | `booking-detail.tsx:399-414, 442-443`; `ExtendReservationModal.tsx:88`; `ActivityBookingCheckout.tsx:27,149`; `ActivityDetails.tsx:40` | D20 |
| F4 | **Checkout edit modal**: bikes are checked against the **cars** endpoint (likely 404, an unhandled rejection with no message). Repricing is proportional `prevTotal / prevDays × newDays`, which drops seasonal, long-stay tier changes and ceil semantics. **No min-days check.** | **H** | `booking-detail.tsx:436-458, 2308-2373` | D21 |
| F5 | **The vehicle page shows one total, the checkout another.** The sidebar ignores the extra day always, and ignores seasonal pricing when long-stay applies. The pre-fill (what checkout shows) includes both. | M | `listingDetails.tsx:436-441, 2077-2262` vs `712-755` | D23 |
| F6 | The front ceils **per day** (`ceil(299.5)=300`); the server multiplies the raw `pricePerDay` and ceils the **total**. At 299.5 × 3 the front shows 900 and the server bills 899. | M | `listingDetails.tsx:435,713` vs `back/controllers/reservationController.js:46-48,194` | D1e |
| F7 | A **503/502 on create leaves an orphan** `awaiting_payment` reservation. The front does not record its id, so the next click creates another one without abandoning the first (the 30-min sweep is the only backstop). | M | `booking-detail.tsx:829-843`; `back/…reservationController.js:704-721` | D25 |
| F8 | Activity checkout: closing the Stripe modal **drops the clientSecret**, so a retry creates a second reservation (no reuse, no abandon). The promo-code input and "special requests" are **dead** (never sent). | M | `ActivityBookingCheckout.tsx:87, 85, 679-695, 833` | D26 |
| F9 | `isBike` has two definitions: `Boolean(car?.engineCC)` (pricing) vs `car?.engineCC !== undefined` (endpoint choice). `engineCC: 0` or `null` gives a bike endpoint with car pricing. | L | `listingDetails.tsx:462` vs `688` | D28 |
| F10 | Delivery is folded into `reservationData.totalPrice` by the **radio `onChange` inside JSX**. The coupon base subtracts it back. If the agency fetch later fails while in delivery mode, the fee stays in the total and enters the coupon base, and `deliveryFee` is posted as `"null"`. | M | `booking-detail.tsx:1793-1848, 564-571, 1245-1248` | D19 |
| F11 | `searchNav` sends `freeDelivery=true`; `listing-grid` reads `delivery`. The filter is silently dropped. | L | `searchNav.tsx:333`; `listing-grid.tsx:52,428` | D30 |
| F12 | The extra-day rule differs **between two front screens**: vehicle page `> 60` min, checkout alert `≥ 120` min. `specs/modules/pricing/commission-model.md` claims "unified to 2 hours … per repo". The **spec is wrong for `listingDetails.tsx`.** | M | `listingDetails.tsx:645,723` vs `booking-detail.tsx:386` | D1a + spec fix |
| F13 | `PAGE-MAP.md` says `booking-success` has a chat CTA and uses `useCompletedReservationCheck`. **Neither exists**: the page has tel/WhatsApp links only, and the hook is used by `home-one.tsx`. | L (doc) | `booking-success.tsx:490-505` | PAGE-MAP fix |
| F14 | Seed TR-01 says "tabs". `reservationsHistory.tsx` has **no tabs**: one list sorted by `createdAt` desc, paged 10 client-side. | L (doc) | `reservationsHistory.tsx:355-358, 493-509` | ✎ TR-01 |
| F15 | Seed AV-05 implies `searchNav` enforces min-days. **It does not.** Same-day ranges are possible; the vehicle page and the server block them. | L (doc) | `searchNav.tsx:316-348` | ✎ AV-05 |
| F16 | Login `redirect` is not checked for same origin (it goes straight to `navigate()`). Signup reads a **different** param, `redirectTo`. | L | `login.tsx:35-38`; `signup.tsx:28` | D29 |
| F17 | A legacy `#sign_in_modal` block (lines 2474-2590, English "Sign In") has **no trigger** (no Bootstrap JS). It is **DEAD**. | L | `booking-detail.tsx:2474-2590` | (D10) |
| F18 | Several money rules live **inside JSX handlers** (rental-type radios, edit-modal submit, eligibility component). A "move-only, no JSX change" extraction cannot lift them without touching an `onChange={…}` attribute. | Process | see §6 | D33 |

---

## 1. Rules table

Columns: **ID** · **Status** · **Exact semantics** · **Source** (file:line) · **Edge cases** · **Existing test** · **Test to add** (U unit, C characterization, E journey, L log).

### AV — availability, dates, minimum stay

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| AV-01 | ✔ | `GET ${BASE_URL}/api/client/{bikes\|cars}/:id/check-availability` with plain `axios` (no auth), params `{startDate:'yyyy-MM-dd' (date-fns format, **local**), returnDate, pickupTime, returnTime}`. The times are `pickupTime \|\| getDefaultTime()`. Real example: `?startDate=2026-11-03&returnDate=2026-11-06&pickupTime=10:00&returnTime=10:00`. The endpoint is chosen by `car?.engineCC !== undefined` (see AV-06b). | `listingDetails.tsx:680-703` | A default time is `HH:mm` of now+1h, unrounded (e.g. `14:37`) and is sent as is | none | C, E, L |
| AV-01b | NEW | **Checkout edit modal** availability: always the **cars** endpoint with `reservationData.car._id`. Dates are `start.toISOString().slice(0,10)` (**UTC, previous day in Morocco**). Times are `editPickup \|\| "12:00"`. Returns `data?.available`. An axios throw is not caught (unhandled rejection, modal stays open, no message). | `booking-detail.tsx:436-458, 2311-2325` | Bike → cars endpoint; local midnight → D-1 | none | C (TZ=Casablanca), L |
| AV-02 | ⚠ | `if (data.available)` (truthy, **not** `=== true`) → pre-fill (PR-05) → `navigate('/pages/booking-detail/'+carId)`. Else `availableHref = '/listings/listing-grid?city&startDate&returnDate&pickupTime&returnTime'`, `notAvailable=true` (banner), `altParams` + `AvailableCarsModal` open. `catch` → `modalMessage = "An error occurred while checking availability. Please try again later."` (**English**) in the "Notification" modal. If `!car` → silently return. | `listingDetails.tsx:705-805` | `available: 1` is treated as available; the error text is English | none | C, E, L |
| AV-03 | ✔ | `minRequiredNights = resolveMinRentalDays(platformMinDays, car.minRentalDays)` = `max(sanitize(p), sanitize(v))`, where `sanitize(x) = finite && ≥1 ? floor(x) : 1`. `platformMinDays` starts at 1 and is set from `fetchPlatformConfig()` (cached promise; on failure the cache is reset and the result is `{minRentalDays:1}`). **Compared against calendar `rentalNights`** (no extra day). The warning shows when `0 < rentalNights < min`, and the reserve button is `disabled={showMinDaysWarning}`. `proceedReserve` re-checks `rentalNights < minDays` (this includes 0) → modal with `listingDetails.minDaysWarning.modalMessage` (`{{minDays}}`, `{{selectedDays}}`). | `platformConfigService.ts:27-69`; `listingDetails.tsx:392-415, 664-674, 2896` | Same-day (0 nights): no warning, the button is enabled, and the modal blocks on Continue. The server min uses `matrixEntry.minRentalDays ?? vehicle.minRentalDays` and **billable days** (D1g) | `platformConfigService.test.ts` (11) | C: 0 nights → modal; E |
| AV-04 | ✔ | `handleRentNow`: missing pickup or return time → set `getDefaultTime()` (now + 60 min, `HH:mm`, **not** snapped to 30 min). `autoFilledTimes = missingPickup \|\| missingReturn`. `showTimeDiffAlert = (ret−pick in minutes) > 60`. Then `setShowTimeConfirm(true)`, **always**. The modal shows `needDates` if `!hasBothDates`, else the dates and times, `rentalNights` plus "+1 day" when the alert is on. «Continuer»: guests → AuthGate; signed-in → `proceedReserve`. | `listingDetails.tsx:316-327, 628-649, 3164-3356` | The initial times are already defaulted at mount (`params.get('pickupTime') \|\| getDefaultTime()`, l.326-327), so `autoFilledTimes` is effectively only true if the user cleared a time, which the UI cannot do. A default like `14:37` is not in `timeOptions` → the select shows its placeholder but the state carries `14:37` | none | C |
| AV-05 | ✎ | `searchNav.handleSubmit`: `city` is required (free text accepted, no match against `cities`). The query is `city` + optional `startDate`/`returnDate` (date-fns `yyyy-MM-dd`, local) + optional `pickupTime`/`returnTime` (**omitted when empty, no default**) + `seats`, `transmission`, `fuelType` (comma list), `freeDelivery=true`. Then `navigate('/listings/listing-grid?…')`. **No min-days and no time default.** Grid endpoint order: `categorySlug` → `getCarsByCategory`; `city` → `available-cars` + `bikes/available` in parallel (bikes errors swallowed); `?type=bikes` → `/api/client/bikes`; else `/api/client/cars`. | `searchNav.tsx:316-348`; `listing-grid.tsx:378-445, 470-505` | URL dates are parsed with `new Date('yyyy-MM-dd')` (**UTC midnight**, l.60-65), which shows the previous day in negative-offset zones. `freeDelivery` is not read by the grid (D30) | none | C, E, L |
| AV-06 | ✎ | `ListingDetailsRouter` decides car vs bike by **which endpoint answers 2xx** (`GET /api/client/cars/:id` first via `axiosInstance`, then `/bikes/:id`). Both fail → `<h2>Vehicle not found</h2>` (English). `MotoListingDetails` is a pure wrapper around the same `listingDetails`. Inside the page, `fetchVehicleDetails` repeats the car-then-bike fetch (duplicate request), and `isBike = Boolean(car?.engineCC)` drives pricing. | `ListingDetailsRouter.tsx:14-72`; `MotoListingDetails.tsx:25-39`; `listingDetails.tsx:939-1043, 462` | 2 car GETs per detail view | none | C, L |
| AV-06b | NEW | Endpoint discriminator in `proceedReserve`: `car?.engineCC !== undefined` (differs from AV-06). | `listingDetails.tsx:688` | `engineCC: null` or `0` → bike endpoint, car pricing | none | U after extraction |
| AV-07 | ✔ | `canResumeCart(startDate, now)`: false if absent or invalid. Else `UTC-day(start) >= UTC-day(now)`. | `abandonedCart.ts:37-44` | Generous by up to a day (UTC vs Morocco) | `abandonedCart.test.ts` | — |
| AV-08 | NEW | **Time options for today**: if `selectedDate.toDateString() === today`, keep only `timeOptions` with `value >= ceil(nowMinutes/30)*30` formatted `HH:mm` (string compare). Three identical copies. At 23:31 the cutoff is `"24:00"` → empty list. | `listingDetails.tsx:1121-1138`; `booking-detail.tsx:1306-1323`; `searchNav.tsx:385-401` | 23:31–23:59 → no option | none | U (`domain/time/timeOptions.ts`) |
| AV-09 | NEW | **Calendar**: PrimeReact range, `minDate={new Date()}`. When both dates are picked they are swapped if reversed, then `setDate1/2`. Selecting one day twice gives 0 nights. | `listingDetails.tsx:2574-2603`; `searchNav.tsx:985-1004` | — | none | C |
| AV-10 | NEW | **Long-stay hint visibility** (the PR-14 condition): shows once per tab session when `agency` is loaded, **no** `pickup/startDate/return/returnDate` URL param, `enabled && (week>0 \|\| month>0)`, and `!sessionStorage['cardnd:lsHint:'+id]`. Body: `desc_week_month` if `month>0`, else `desc_week_only`. | `listingDetails.tsx:493-515` | Deps include `translations`: switching language does not re-show it (key already set) | none | C, E (storage) |

### PR — vehicle pricing

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| PR-01 | ✔ | `computeRentalDays(s,e,pt,rt)`: null → 1; invalid → 1; `base = max(1, round((UTCday(e)−UTCday(s))/86400000))`; `extra = toMin(rt)−toMin(pt) ≥ 120 ? 1 : 0`; `toMin('')=0`. Byte-for-byte the same as `back/utiles/rentalDays.js:22-36`. **Used by:** checkout InitiateCheckout/Purchase quantity, edit-modal repricing, booking-success "N jours". **Not used** by the vehicle page. | `core/utils/rentalDays.ts:21-39` | Missing return time → `0 − pick < 120` → no extra. Missing pickup time + return 02:00 → +1 | **none** | U: 10:00→11:59 = +0; →12:00 = +1; same day = 1; 1 night = 1; `''`/`undefined` times; DST day (Math.round) |
| PR-02 | ✔ | Legacy estimate: `rentalDays = differenceInCalendarDays(date2, date1)` (local calendar days). `extraDayForTime = (retMin − pickMin) > 60 ? 1 : 0`, where `parseInt` of `HH`/`mm` comes from `selectedPickupTime`/`selectedReturnTime` (already defaulted). | `listingDetails.tsx:712, 716-723` | 61 min → +1 (server +0 until 120) | none | U on `domain/vehicles/estimate.ts` |
| PR-03 | ✔ | `basePerDay = Math.ceil(car?.pricePerDay \|\| 0)` (computed twice: l.435 render, l.713 pre-fill). | `listingDetails.tsx:435, 713` | `pricePerDay` absent → 0 | none | U |
| PR-04 | ✔ | `getLongStayConfig(a)`: `!a` → disabled; `root = a.longStayDiscounts ?? a.longStayDiscount ?? {}`; `enabled: Boolean(root.enabled)`, `week: Number(root.weeklyPct\|\|0)`, `month: Number(root.monthlyPct\|\|0)`. Tier memo: `!enabled \|\| nights ≤ 0` → none; `nights ≥ 28 && month > 0` → monthly; `nights ≥ 7 && week > 0` → weekly; else none. `nights = rentalNights` (calendar, no extra day). The source is the **agency** document from `GET /api/client/agencies/:agencyId`. **Applies to bikes too in the memo**, but PR-05 only *applies* it to cars (`!isBike`). | `listingDetails.tsx:422-432, 477-485` | Server: `cfg.enabled === false` disables, and `enabled` is `!!v.enabled` from the AppParam → equivalent. Agency docs may never carry the field → always none | none | U: the 7 seed cases + `longStayDiscount` (singular) fallback + string pct `"10"` |
| PR-05 | ✔ | **Pre-fill total** (`proceedReserve`, success branch): `discPct = longStay.pct \|\| 0`; `rawTotal = (isBike && bikeTier) ? bikeTier.pricePerDay × (rentalDays + extra) : computeDayByDayTotal()`; `totalPrice = (!isBike && discPct) ? Math.ceil(rawTotal × (1 − discPct/100)) : rawTotal`. **Display** (sidebar, see PR-15): `appliedPerDay = pct ? floor(basePerDay × (1−pct/100)) : basePerDay`; `totalAfter = nights>0 ? ceil(basePerDay × nights × (1−pct/100)) : basePerDay`. | `listingDetails.tsx:436-441, 714, 752-755` | The discount applies to the extra day too. A bike without a matching tier takes the day-by-day path (seasonal included) | none | U (case table §2.1) |
| PR-06 | ⚠ | `computeDayByDayTotal`: no intervals → `basePerDay × (rentalDays + extra)`. Else `cur = new Date(date1)`; `while (cur < date2)`: `hit = intervals.find(iv => cur >= new Date(iv.start) && cur < new Date(iv.end))`; add `hit ? hit.basePricePerDay : basePerDay`; `cur.setDate(+1)` (local). Extra day: priced with the first interval where `date2 ≥ s && date2 < e`. Interval prices are **pre-processed at fetch**: `basePricePerDay = ceil(iv.basePricePerDay × (1 + commissionPct/100))`, `commissionPct = spRes.data.commissionPct ?? 0`, then filtered `isActive`. Source: `GET /api/seasonal-pricing?agencyId&brand&subBrand&vehicleType` (errors swallowed). | `listingDetails.tsx:726-750, 963-983, 1009-1028` | **TZ caveat:** `cur` is local midnight, `iv.start` parses as UTC if it is an ISO date. In UTC+1 the first interval day misses and the day after `end` hits (the interval shifts one day later). The total changes only when the shift crosses `date1`/`date2`. **Depends on the stored format of `iv.start/end`, which I cannot see** → stop-and-report S1 | none | U with `TZ=Africa/Casablanca` and `TZ=UTC` |
| PR-07 | ✔ | `bikeTier`: `!isBike \|\| !tiers?.length \|\| nights ≤ 0` → null; else highest `t.days ≤ nights` (reduce, a tie keeps the first). Pre-fill: `tier.pricePerDay × (nights + extra)`. Display: `bikeTierTotal = tier.pricePerDay × nights`, `bikeBasePerDay = tiers.find(days===1)?.pricePerDay ?? basePerDay`. No long-stay is applied. | `listingDetails.tsx:462-475, 752-753` | The tier is chosen on nights **without** the extra day (server: billable days) | none | U |
| PR-08 | ✔ | `discountMeta = (!isBike && discPct) ? {pct, fromDays: longStay.fromDays, basePricePerDay: basePerDay} : undefined`. Pre-fill also sets `car`, `bike`+`vehicleType:'bike'` (bikes only), `rentalType:'pickup'`, `sameReturnLocation:true`, `startDate:date1`, `returnDate:date2` (Date objects), `pickupTime`, `returnTime`, `totalPrice`. Spread **over** the previous draft (`setReservationData({...})` **replaces** the object: personal fields from an earlier draft are dropped). | `listingDetails.tsx:756-774` | `setReservationData` with an object literal, not an updater → previous `firstName/phone/...` lost | none | U, C (storage snapshot) |
| PR-09 | ⚠ | Delivery: `GET ${BASE_URL}/api/agencies/:agencyId` (not `/client/agencies`) when the car, start and return are known. `deliveryFee = enabled ? (Number(data.deliveryPrice)\|\|0) : null`, with `enabled = deliveryEnabled === true \|\| === "true"`. Error → null. The rental-type card renders only when `deliveryFee !== null`. Radio "delivery": `totalPrice += fee` (unless already delivery), `toFixed(2)`. Radio "pickup": `totalPrice -= fee` if it was delivery, and `deliveryLocation` is cleared. An address is required when delivery (CK-01). Coupon base: `rawSubtotal − deliveryFee` when delivery and fee > 0. Payload: `deliveryFee: delivery ? (fee\|\|0) : 0`. FormData appends `deliveryLocation` + `deliveryFee=String(deliveryFee)` only if delivery **and** `deliveryLocation` is non-empty. | `booking-detail.tsx:212-248, 564-571, 713, 1245-1248, 1775-1862` | A fee of 0 is shown as "free delivery". A persisted `rentalType:'delivery'` survives reload but `deliveryLocation` (local state) does not. Server fee = matrix → agency → 0, and 0 if `freeCityDelivery` (D1h) | none | C, E, L |
| PR-10 | ✔ | `GET ${BASE_URL}/api/coupons/check?code=<trimmed>` (plain axios). Empty → `coupon.messages.enterCode`. `!data.success \|\| !data.data` → `data.message \|\| invalidGeneric`. Success → `couponInfo` set; `couponCode` is replaced by the server's normalized `info.code`. Input upper-cases as you type. `couponDiscount = (couponInfo && baseCarOnly > 0 && pct > 0) ? baseCarOnly × pct / 115 : 0` (**float, unrounded**). `finalSubtotal = max(0, rawSubtotal − couponDiscount)`. Display uses `fmtPrice` (MAD rounds to a whole unit). | `booking-detail.tsx:561-585, 608-668, 1947-1955` | Server: `round2(computedTotal/(1+rate) × pct/100)` on the **server** total (D6 + D1). Editing the code after applying does not clear `couponInfo`, but `couponCode` changes and is what gets posted | none | U (`domain/booking/coupon.ts`), E |
| PR-11 | ⚠ | The server overwrites the client `totalPrice` (`back/…reservationController.js:531-535`). `quote` returns `{success,totalPrice,platformFee,agencyRevenue,deliveryFee,nights,converted}`. **Auth is required** (F2). The front uses the quote **only** under `commission_only` and keeps only `{totalPrice, platformFee, agencyRevenue}` when `success && isFinite(agencyRevenue)`. The front never sends `currency` → `converted` is always null. | `booking-detail.tsx:280-356`; `back/…reservationController.js:900-1035` | 401 for guests → quote null → pay blocked | none | E (mock quote ≠ estimate) |
| PR-12 | ✔ | `previewPlatformFee(total, q) = (q?.agencyRevenue == null \|\| !finite) ? null : max(0, ceil(total) − agencyRevenue)` (null if total < 0). `computeOnlineSplit(total, mode, fee)`: `total = max(0, Number(total)\|\|0)`; not `commission_only` or fee not finite → `{online: total, onSite: 0, mode:'full'}`; else `online = clamp(round(fee), 0, total)`, `onSite = total − online`. `onSiteRemainderMad(r) = round(max(0, total − chargedPortionMad))`, 0 if either is missing. | `paymentFlow.ts:99-158` | `total` is the **front estimate** (`finalSubtotal`), so the preview fee absorbs every estimate error (D1) | `paymentFlow.test.ts` | U: total float `1725.65` → ceil |
| PR-13 | ⚠ | `formatPrice(mad, cur, rate)`: cur≠MAD with an invalid rate → MAD format. `convertMad = round2(m × rate)`. `formatAmount`: MAD `fr-MA` 0 dp; EUR `fr-FR` 2 dp; USD `en-US` 2 dp; unknown → MAD. **Legacy violations found** (RV must not copy them): `` `${reservation.totalPrice} MAD` `` (`reservationsHistory.tsx:211, 894`), `ExtendReservationModal.tsx:391,399,404` (`MAD`), JSON-LD `priceCurrency:"MAD"` (fine: schema), pixels `currency:"MAD"` (fine: analytics). | `core/utils/currencyFormat.ts:21-61` | — | `currencyFormat.test.ts`, `noHardcodedCurrencyLabel.test.ts` | U (new RV/domain scan) |
| PR-14 | ✔ | See AV-10. Key `cardnd:lsHint:${id}`, value `"1"`. | `listingDetails.tsx:500-513` | — | none | C, E |
| PR-15 | NEW | **Sidebar display total** (what the vehicle page shows before Reserve): bike+tier+nights>0 → `bikeTierTotal` (no extra day); else nights>0 && pct → `totalAfter` (**no seasonal, no extra day**); else `seasonalTotal ?? totalBase ?? basePerDay` (**no extra day**), labelled "pour N nuit(s)" with `rentalNights \|\| 1`. `seasonalTotal` = the same loop as PR-06 without the extra day, null when there are no intervals or nights ≤ 0. | `listingDetails.tsx:439-459, 2023-2262` | Differs from the pre-fill whenever extra=1, or seasonal+long-stay (D23) | none | C |
| PR-16 | NEW | **Checkout extra-day row** (display only): `showTimeDiffAlert = extraDayForTime = (ret−pick) ≥ 120`. When on, a row shows `fmtPrice(car.pricePerDay × 1)` (raw, not ceiled). It is **not** added to the total. | `booking-detail.tsx:370-389, 1987-1996` | 61-119 min: the vehicle page billed +1 day, the checkout shows no row | none | C |
| PR-17 | NEW | **Edit-modal repricing**: `deliveryPart = (delivery && fee) ? fee : 0`; `prevCarOnly = max(0, total − deliveryPart)`; `effectivePerDay = prevDays>0 ? prevCarOnly/prevDays : 0` with `prevDays = computeRentalDays(prev…)`; `newDays = computeRentalDays(edit…)`. Bike tiers present → `tier(highest days ≤ newDays, else the **smallest-days** tier).pricePerDay × newDays`. Else `effectivePerDay × newDays`. `total = round2(newCarOnly + deliveryPart)`. Guards: both dates set and `editDate1 ≤ editDate2` (same day allowed), then the availability check (AV-01b). **No min-days check.** | `booking-detail.tsx:2308-2373` | Mixes PR-02 days (>60) with PR-01 days (≥120): with a 61-min diff the first total included +1 day and `prevDays` does not, so `effectivePerDay` is inflated | none | U (`domain/booking/editRepricing.ts`) |
| PR-18 | NEW | **Agency rule statements**: pick the `isDefault` doc, else `[0]`; per rule: bool-like → `clientOn`/`clientOff` trimmed; object with finite `thresholdPerDay` and `pricePerKm` → `` `Au-delà de ${t} km/jour : ${fmtPrice(p)}/km.` `` + optional custom `clientOn`; non-empty string → itself; flatten, filter falsy. Rendered with regex highlighting into `dangerouslySetInnerHTML` (l.3383-3400). | `listingDetails.tsx:531-590, 3383-3400` | A `([\d.,]+)\s*(MAD)` highlight regex survives from before currency conversion | none | U |
| PR-19 | NEW | **Seasonal calendar marker**: a day gets an amber underline when inside any interval (same `≥ s && < e` test, same TZ caveat). | `listingDetails.tsx:1164-1168` | — | none | C |

### PAY — payment

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| PAY-01 | ✔ | `CASH_ON_DELIVERY_ENABLED=false`; `resolvePaymentMethod` → `'online_payment'`. The checkout also hardcodes `paymentType = "card"` (l.67), so the cash branch (l.736-752, navigate after 900 ms) is unreachable. | `paymentFlow.ts:16-40`; `booking-detail.tsx:67, 736-752` | — | `paymentFlow.test.ts` | — |
| PAY-02 | ✔ | Mode from `GET ${BASE_URL}/api/config/platform` (a separate call from `platformConfigService`, not cached) → `normalizeOnlinePaymentMode`. Failure keeps `'full'`. Title: `reserveNowTitle` (commission_only) / `payNowTitle`. Today amount `todayAmount{amount}=fmtPrice(onlineMad)`. Partial notice when `onSiteMad > 0`. | `booking-detail.tsx:253-267, 2056-2096` | `/api/config/platform` is fetched twice per checkout path (page + listing via service) | `paymentFlow.test.ts` | C, E (both modes) |
| PAY-03 | ✔ | `platformFeeMad = commission_only ? previewPlatformFee(finalSubtotal, quote) : null`; `amountKnown = mode≠commission_only \|\| fee != null`; `canSubmitPayment = !isOnline \|\| amountKnown`. Button `disabled={isSubmitting \|\| !canSubmitPayment}`. Label: submitting → `processing`; `!amountKnown` → `calculating`; `finalSubtotal > 0` → `payAmount{amount}=fmtPrice(onlineMad)`; else `continueBooking`. If clicked while blocked: `apiError = partialNotice.amountPending`. Quote effect deps: mode, vehicleType, car/bike id, dates, times, rentalType; it sets `quote=null` before each fetch. | `booking-detail.tsx:280-356, 593-605, 705-708, 1144-1164` | A coupon is not a quote input (re-derived) | none | C, E |
| PAY-04 | ✔ | `isPaymentComplete(s) ∈ {succeeded, requires_capture}`. | `paymentFlow.ts:50-54` | — | `paymentFlow.test.ts` | — |
| PAY-05 | ⚠ | `payloadKey = JSON.stringify({vehicle: bike? bike._id : car._id, start: formatDateLocal(startDate), end, pickupTime, returnTime, total: payload.totalPrice (=finalSubtotal), coupon: couponCode.trim().toUpperCase(), currency: effectiveCurrency, rentalType, deliveryLocation: delivery ? deliveryLocation : ""})` (**key order matters** for equality). Same key and `clientSecret` → reopen (`open:true`), **no** InitiateCheckout suppression (it already fired). Different key and the previous `reservationId && clientSecret` → `PATCH /api/reservations/:id/abandon-payment` via `axiosInstance` (fire and forget, errors swallowed), then create. **Order of side effects per click:** InitiateCheckout pixel → `isSubmitting` guard → validate → amount guard → `setReservationData(payload)` (persists `totalPrice=finalSubtotal`, F1) → token-expiry check → payloadKey compare → abandon → POST. | `booking-detail.tsx:671-845` | **F1**: with a coupon the key changes on every retry. Guests: abandon is `clientAuth` → 401 swallowed (no interceptor redirect, no token) → orphan | none | C, E, L (sequence) |
| PAY-06 | ✔ | `paymentInfo = resp.data.payment`. `zeroFee` → `navigate(bookingSuccess, {state:{reservation}})` (paidRef **not** set, but the stage is "none" or "form"… see §3.1). No `clientSecret` → `throw new Error("clientSecret manquant")` → caught → `apiError = err.response?.data?.message \|\| toastMessages.reservationFailed` (the "clientSecret manquant" text is **not shown**: `err.response` is undefined, so the generic message appears). `amountOnSite = onSiteRemainderMad(reservation) > 0 ? it : undefined`. `createdReservationRef = reservation`. Modal props: `amountOnline: payment.amount`, `amountCurrency: payment.currency`, `totalPrice: reservation.totalPrice`, `startDate`, `pickupTime` from the reservation, `carLabel = [car.brand, car.subBrand].filter(Boolean).join(" ")` (**objects** if populated: renders `[object Object]`). | `booking-detail.tsx:788-828` | carLabel with brand objects | none | C, E |
| PAY-07 | ✔ | `err.response.status === 503` → `apiError = data.message \|\| "Devise temporairement indisponible, réessayez ou payez en MAD."` (shown inline as `apiError`, not a toast). Server body includes `data: reservation` (orphan, F7). | `booking-detail.tsx:831-838` | 502 → generic path | none | C, E |
| PAY-08 | ✔ | Multipart `FormData`: `bike`+`vehicleType=bike` or `car`+`vehicleType=car`; `client` (resolvedClientId = `client.clientId\|\|_id\|\|id\|\|""`); `rentalType`; `sameReturnLocation` (String); `startDate`/`returnDate` (`formatDateLocal`, local Y-M-D); `totalPrice=finalPrice.toFixed(2)`; [`deliveryLocation`, `deliveryFee`]; `returnLocation`; `pickupTime\|\|"12:00"`; `returnTime\|\|"12:00"`; `firstName`; `lastName`; `country=country?.name`; `city`; `email`; `phoneNumber` (dial code + local digits); `driverLicenceAge`; `termsAccepted` (String); `paymentMethod`; `currency` (online); [`couponCode` upper-cased]. Headers: `X-Meta-Event-Id` (`crypto.randomUUID()` or `Math.random().toString(36).slice(2)`), `X-Meta-FBP`, `X-Meta-FBC` (cookie or `""`), `Authorization` if `jwt_token`. **After** a 2xx: `trackStd("Purchase", {value: finalPrice×0.10, currency:"MAD", contents:[{id: data.car._id, quantity: computeRentalDays(...), item_price: Number(vehicle.pricePerDay)\|\|0}], num_items:1}, eventId)`. | `booking-detail.tsx:1209-1304` | Purchase fires at reservation creation, **before** payment, and again on every retry (new event id). `value` is a float. No Purchase on 4xx/5xx | none | E, L |
| PAY-09 | ✔ | `PaymentModal` (frozen): on `open && clientSecret` → `GET /api/payments/config` (axiosInstance) → `configured && publishableKey` → `loadStripe` (memoized module-wide on the **first** key). `confirmPayment({redirect:'if_required', return_url: location.href})`. Error → `stripeError.message \|\| "Le paiement a échoué…"`, same intent retried. Complete → `POST /api/payments/finalize {paymentIntentId: pi.id \|\| prop}` (errors swallowed) → `onPaid()`. Otherwise "Le paiement n'a pas abouti. Statut : …". The policy list uses `vehiclePickupDateTime(startDate, pickupTime)` + `refundPolicyPreview` unless `policyText` is given. | `PaymentModal.tsx:74-109, 154-188` | — | none | E (Stripe test mode, Phase 4) |
| PAY-10 | ✔ | `leaveGuardStage`: paid → none; `reservationId && clientSecret` → `unpaid`; `touched` non-empty → `form`; else none. Armed → `beforeunload` + history sentinel (`pushState`). Back → `pending='back'`. Modal close → `requestLeave('paymentModal')` (returns true if unarmed). Stay re-pushes the sentinel for back; Leave → `history.back()` (back) or close the modal. `paidRef` is a ref, read at render: it is set in `onPaid` before `navigate`. | `useLeaveCheckoutGuard.ts:25-120`; `booking-detail.tsx:136-148, 2253-2283` | `zeroFee` navigates without setting `paidRef`; the stage at that moment is "form" (touched) → the sentinel is armed but `navigate()` is a push, so no popstate. Back from success then lands on the sentinel → see §3.1 | `leaveCheckoutGuard.test.tsx` | E |
| PAY-11 | ✔ | Resume: `PATCH /api/reservations/:id/resume-payment {currency}` (`useCurrency().currency`, **not** `effectiveCurrency`). `data.zeroFee \|\| !data.clientSecret` → refetch the list. Else PaymentModal with `amountOnline=data.amount`, `amountCurrency=(data.currency\|\|"MAD").toUpperCase()`, `totalPrice`, `startDate`, `pickupTime` from the row, `holdUntilConfirmation`, **no `amountOnSite`** (the commission_only remainder is not shown). Error → `resumeErrorKey(code)` → `translations.reservationsHistory.cart.errors[key]` on that card; refetch unless `generic`/`rateUnavailable`. Close or paid → close + refetch. | `reservationsHistory.tsx:548-600, 1100-1121`; `abandonedCart.ts:51-64` | — | `abandonedCart.test.ts` | E |
| PAY-12 | ✔ | `refundPolicyPreview(pickup, now)`: `lead = (pickup−now)/86400000` (**fractional**); `≤2` → `[full]`; `≤4` → `[full until −48h, minus_commission]`; else `[full until −48h, minus_commission until −24h, half]`. `vehiclePickupDateTime(ymd, time)` = `Date.UTC(Y,M,D,h,m)`: the pickup time is read as a **UTC** wall time (1 h off the Morocco wall clock, mirroring `back/services/cancellationPolicyService.js:57-61`). Checkout builds `ymd` from **local** date parts (l.1087-1096). Server uses `createdAt` instead of now. | `paymentFlow.ts:165-203`; `booking-detail.tsx:1087-1126` | Boundary: exactly 48 h lead → `full`. 4 d + 1 ms → 3 tiers | `paymentFlow.test.ts` (no exact boundaries) | U: lead = 2d exactly, 2d+1ms, 4d, 4d+1ms |

### CK — checkout form

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| CK-01 | ✔ | `validateFields()` errors, in this order: `firstName` (`driverNameRequired`); `lastName` only if `!isAuthenticated` (`driverSurnameRequired`); `email` (presence only, no format); `country`; `city`; phone: empty → `"Required"` (**English literal**), else `local = digits(phone)` with the dial-code prefix stripped **only if it starts with it**, `length ∉ {9,10}` → `phoneRequired`; delivery and blank `deliveryLocation.trim()` → `toastMessages.deliveryAddressRequired`; licence age empty → required, `'less_than_2_years'` → `billingInfo.driverLicenceAgeWarningBody`; `!termsAccepted` → `termsRequired`. On failure: `setTouched` for all 9 fields, then after 50 ms scroll to the first `.is-invalid, .terms-required-error`. Licence options: `less_than_2_years`, `2_to_4_years`, `5_years_plus`. | `booking-detail.tsx:495-551, 1700-1730` | Server also blocks `less_than_6_months`, `6_months_to_1_year`, `1_to_2_years` (not offered). Authenticated: `firstName` is **overwritten** from `client.clientname` on every `client` change (l.476-484) | none | U (`domain/booking/validation.ts`), C, E |
| CK-01b | NEW | Phone input: `maxLength 10`; `onChange` → `phoneDialCode + digits(value).slice(0,10)`. Changing the dial code keeps the local digits. The initial dial code is `detectDialCode(reservationData.phoneNumber \|\| "")`. | `booking-detail.tsx:109-111, 1540-1590` | — | none | U (`domain/booking/phone.ts`) |
| CK-01c | NEW | City mismatch alert: `baseCity(s) = s.split(" - ")[0].toLowerCase().trim()`; alert if a value is chosen and it matches neither `car.city` nor any `car.displayCities`. Informational only. | `booking-detail.tsx:874-883` | — | none | U |
| CK-01d | NEW | Default country: if `!reservationData.country` → `countryOptions[0]` (Morocco; the order is load-bearing). Selection is matched by `code` or `name`. | `booking-detail.tsx:486-493, 1193-1204` | — | `countryOptions.test.ts` | — |
| CK-02 | ✔ | After validation and the amount guard, **after** the draft is persisted: `storedToken && isTokenExpired(storedToken)` → `AuthService.logout()`, `apiError = "Votre session a expiré…"`, `redirectToLogin(pathname+search)` (a hard `window.location` to `/authentication/login?session=expired&redirect=…`). The draft survives (it was just saved with the coupon-adjusted total, F1). Guests (no token) pass through. | `booking-detail.tsx:726-734`; `sessionExpiry.ts:39-47` | — | `sessionExpiry.test.ts` | E |
| CK-03 | ✔ | Vehicle page «Continuer» (`!isAuthenticated`) → `resumeReserveRef = () => proceedReserve(pendingCarId)` (closure over the current render), then `showAuthModal`. `onAuthSuccess` closes, clears the ref and calls it. AuthGate (`allowGuest={false}`): Google-first; email sign-in/sign-up. Signup: `PASSWORD_RULE=/^(?=.*[A-Za-z]).{8,}$/` → toast; name required; then `register(name,email,pw,marketingConsent)` + `login`. **`marketingConsent` defaults to `true` (pre-checked).** Error mapping: `code` first (`EMAIL_EXISTS`, `ACCOUNT_NOT_FOUND`, `INVALID_CREDENTIALS`, `GOOGLE_AUTH_ACCOUNT`), then message regexes (exists / invalid creds / not found / password-8 / invalid email / network), then `status 429`, `≥500`, then `msg \|\| generic`. `EMAIL_EXISTS` on signup → switch to sign-in and clear the password. Google failure → fixed toast. | `listingDetails.tsx:297-302, 3341-3353`; `AuthGate.tsx:17-132, 416-433` | The ref closure captures `date1/date2/times` at click time | none | U (`domain/auth/authErrors.ts`, verbatim), C, E |
| CK-04 | ✔ | `draftReservation` = `JSON.stringify({...data, startDate: iso\|null, returnDate: iso\|null})` on **every** state change. Load: parse, revive the two dates with `new Date(iso)`. Corrupt → defaults. `resetReservationData` exists but **no page in this flow calls it** (the draft persists after success). | `ReservationContext.tsx:74-189` | Defaults include `depositReduction:1000`, `paymentMethod:'card'` | none | E (storage) |
| CK-05 | ⚠ | `InitiateCheckout` fires **at the top of every Pay click, before every guard** (also on double click, on failed validation, and on modal reopen): `days = computeRentalDays(start, return, pt, rt)`, `perDay = Number(car.pricePerDay)\|\|0` (raw, not ceiled), `delivery = rentalType==='delivery' ? Number(deliveryFee\|\|0) : 0`, `value = perDay×days + delivery`, `currency:"MAD"`, `num_items:1`, `contents:[{id: car._id, quantity: days, item_price: perDay}]`. Form-Enter path (`handleSubmit`) validates once, sets `totalPrice = Number(finalSubtotal.toFixed(2))`, then calls `handleConfirmAndPay` (which validates again). | `booking-detail.tsx:671-697, 1174-1185` | Pixel value ignores the discount, seasonal and coupon | none | E, L (count of events per click pinned) |

### AU — auth and session

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| AU-01 | ✔ (out of read list) | See `STORAGE.md`. | `AuthContext.tsx`, `authService.ts` | — | `authSessionBoot`, `clientSessionMerge` | E |
| AU-02 | ✔ | 401 → logout + redirect only if a token is stored and `!isAuthEndpoint(url)`, where the markers are `/auth/login`, `/auth/register`, `/auth/google`, `/forgot-password`, `/reset-password`. Pages that use plain `axios` with a hand-attached token bypass it (`booking-detail` quote/create, `CancelReservationModal` sends a header via axiosInstance anyway). | `sessionExpiry.ts:50-61` | — | `unauthorizedInterceptor.test.ts` | — |
| AU-03 | ⚠ | `redirectToLogin(from)` no-ops on an auth page. It sets `session=expired` always and `redirect=from` if `from` is not an auth page. Login: `resolveRedirect = location.state?.from \|\| ?redirect \|\| "/index"` → `navigate()`. **No same-origin validation** (D29). Signup uses `?redirectTo` (default `/index`); login → signup link forwards `redirectTo`. | `sessionExpiry.ts:39-47`; `login.tsx:35-38, 157`; `signup.tsx:28, 53` | `?redirect=//evil` → React Router pushState of a protocol-relative URL → SecurityError (no open redirect, but a crash) | `sessionExpiry.test.ts` | E |
| AU-04 | ✔ | `?session=expired` → `toast.info("Votre session a expiré. Veuillez vous reconnecter.")` (toast, not an inline notice). | `login.tsx:41-46` | Re-fires on every `location.search` change | none | E |
| AU-08 | ✔ | Forgot: `AuthService.forgotPassword(email)` → `toast.success(data.message \|\| English)` → navigate login. Reset: link params `id` + `token` are required; rule `/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/`; confirm must match; success → toast, navigate login after 3000 ms. English toasts throughout. | `forgotpassword.tsx:17-26`; `resetpassword.tsx:37-80` | Special characters rejected (D5) | none | U (`passwordRules.ts`), E |
| AU-05 | ✔ | AuthGate Google: `GoogleLogin.onSuccess(res)` → no `credential` → return; else `loginWithGoogle(res.credential)` → `onSuccess()`; failure → toast "Échec de la connexion Google…". | `AuthGate.tsx:416-433` | — | none | E (mocked) |
| AU-06 | ✔ | `register(clientname.trim(), email.trim(), password, marketingConsent)` then `login(email, password)` (AuthGate). Signup: `register(clientname, email, password, marketingConsent)` (untrimmed) then `login`. | `AuthGate.tsx:116-117`; `signup.tsx:48-51` | Trim differs between screens | none | E, L |
| AU-07 | ✔ (out of read list) | Not re-audited; see `STORAGE.md`. | `AuthContext.tsx` | — | — | E |
| AU-09 | NEW | Signup: `/^(?=.*[A-Z])(?=.*[0-9]).{8,}$/` → inline `passwordError` (FR). Then register + login → `navigate(redirectTo)`. | `signup.tsx:34-53` | — | none | U |

### AC — experiences

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| AC-01 | ✔ | `useActivityQuote`: `key = JSON.stringify([optionId, slotId, date, startTime, participants, children, infants, grantId, addonNames, pickup])`. Disabled or `participants < 1` → `{quote:null}`. Else `loading:true` (the previous quote stays visible), a **250 ms** debounce, ticket guard (only the last request writes). Error → `{quote:null, error: msg}`. `fetchActivityQuote`: body sends choices only. With a grant → `axiosInstance` (dynamic import, auth); else plain axios. Maps minor → major. `bookable = data.bookable !== false`. `quoteTotal(null) = null`. | `useActivityQuote.ts:19-58`; `activityQuote.ts:78-145` | Detail page quote omits slot, addons, pickup. Checkout quote is disabled while `eligibility.requested && !grantId` | `activityQuote.test.ts` | — |
| AC-01b | NEW | Checkout `canSubmit = activity && selectedSlot && participants>0 && groupOk && questionsOk && allocationOk && fullName && email && (!waiverRequired \|\| waiver) && (!elig.requested \|\| grantId) && quote && quote.bookable && !quoteLoading && !submitting`. `groupOk = adults+children+infants ∈ [bounds.min, bounds.max]` (pack bounds), but the error text quotes `activity.groupSizeMin–Max`. `allocationOk`: allocation off, or ≥1 driver age and drivers+passengers = headcount and all integers 0..120. `questionsOk`: every required question answered (trim). Phone is **not** required. | `ActivityBookingCheckout.tsx:180-248, 454-458` | — | none | U, C |
| AC-01c | NEW | Create: guests → `pendingActionRef = createReservation` + `ActivityAuthModal`. `POST /api/client/activity-reservations` (axiosInstance) with `participants` array (`name` = fullName for #0, `age:30`, `isChild:false`), `country:'Maroc'`, `city: activity.city`, `currency: effectiveCurrency`, name split on the first space. `zeroFee` → success route with state. No `clientSecret` → throw. Error → `alert(tb.error + msg)` (**native alert**). Paid → navigate with `status:'pending'`, `payment.status:'requires_capture'` forced into the state. Close → `{open:false}` (secret dropped, F8). | `ActivityBookingCheckout.tsx:250-340, 824-853` | — | none | C, E, L |
| AC-02 | ✔ | `activityFromPrice = fromPriceMinor/100 \| null`; `activityCompareAt = compareAtFromMinor/100 \| null`; `optionPrice`: `per_group` → `groupPriceMinor`, else `fromPriceMinor`; `included = groupSizeIncluded`. Detail headline `unitPrice`: per_group → `activityFromPrice(activity)`, else `optionPrice.amount ?? activityFromPrice`. | `activityQuote.ts:151-202`; `ActivityDetails.tsx:162-167` | — | `activityReferencePrice.test.tsx` | — |
| AC-03 | ✔ (+) | As seeded, **plus**: when `activity.cancellationTerms.fullRefundHoursBefore != null`, the custom copy `Remboursement intégral jusqu'à N heures avant ; non remboursable ensuite` wins (both `cancelPolicyShort` and `Full`). Unknown policy → null. | `activityPolicy.ts:44-50`; call sites `ActivityBookingCheckout.tsx:809, 832`, `ActivityDetails.tsx:~742` | — | none | U |
| AC-04 | ✔ | See §3.2. Selection key `JSON.stringify([activityId, option._id, !!option.eligibilityPolicy.enabled, date, participantCount])`; storage `activity-eligibility:${key}` = request id. Grant = `status==='approved' && !reservation ? _id : null`. | `ActivityEligibilityRequest.tsx:4-33` | Re-checking the box after unchecking grants `request._id` if approved **without** the `!reservation` test (l.32) | `activityEligibilityRequest.test.tsx` (2) | U: uncheck/recheck; rejected → new request; unauthenticated remembered |
| AC-05 | ✔ | `activityOptions` sorted by `order`. `defaultOption` = `fromPriceOptionId` match, else `isDefault`, else first. `participantBounds`: per_group → `{1, max(1, maxParticipants\|\|actMax), fixed: max===1}`; no tiers → `operationalGroupSize` or the activity bounds; tiers → min of mins (≥1), max of maxes, an unbounded tier → `max(lo, actMax)`; `fixed = !unbounded && lo===hi`. The headcount is clamped to the bounds on change. `optionTimes`: an active schedule covering the date (string compare on `slice(0,10)`), weekday from `new Date(date+'T12:00:00').getDay()` (local noon), `weeklySlots` times or `openingHours` window starts; no schedules → `scheduleTemplate.weeklyPattern`. Slot match: `date.slice(0,10)===selectedDate && startTime===selectedTime && status==='open' && (!slot.optionId \|\| ==selectedOptionId)`. Switching option resets pickup, answers, ages; selecting an option card also clears addons. | `activityPricing.ts:18-144`; `ActivityBookingCheckout.tsx:156-218, 488` | Children "+" is capped by `adults+children+infants ≥ bounds.max`; the adults counter ignores children | none | U, E |
| AC-05b | NEW | Date defaults: `todayISO()` = `new Date().toISOString().slice(0,10)` (**UTC**). Checkout with no preselected date: loop 14 days from now, matching the local `getDay()` against the pattern, but storing `d.toISOString().slice(0,10)` (**UTC**) → between 00:00 and 01:00 Morocco time the stored date is the previous day. Detail → checkout carries `date,time,pax,opt` in both router state and the query. | `ActivityBookingCheckout.tsx:27, 51-57, 137-154`; `ActivityDetails.tsx:40, 132-145` | D20 | none | U (TZ) |
| AC-05c | NEW | Detail page: packs are hidden until a date is picked (`dateChosen`), Reserve is `disabled={!groupOk \|\| (packs && !dateChosen)}`, and Reserve **requires auth** (`requireAuth(goToCheckout)`). `groupOk` uses the activity bounds (not the pack bounds). The canonical URL redirect `replace`s to `activityDetailPath` when `publicId` exists and the path differs (query kept). | `ActivityDetails.tsx:66-145, 190-192, 731-735` | — | `activitySeo*` | C, E |
| AC-06…AC-10 | ✔ | Not re-audited (outside the money and date read list); pinned by the existing tests listed in the seed. | — | — | as seeded | as seeded |

### TR — trips

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| TR-01 | ✎ | **No tabs.** `GET /api/stats/client/reservations` (axiosInstance + explicit Bearer). No token → `navigate(login, {state:{from}})`. Sort by `createdAt` desc client-side. Activity rows: `hasRating = !!activityRating.createdAt`. Then `hydrateVehicleRatings` (`GET /api/ratings/client` → index by carId, first wins). Paging: `RESERVATIONS_PER_PAGE=10`, `pageSlice`, `clampPage` on a length change, `pageWindow(7)`; scroll to the top on a page change. Unauthenticated → `navigate('/', {replace:true})` and render null. | `reservationsHistory.tsx:272-402, 493-509, 997-1054` | Dates rendered `en-US` (l.404-410). Vehicle "days" = `max(1, ceil(abs(end−start)/86400000))` (≠ `computeRentalDays`) | `pagination.test.ts`, `clientRatings.test.ts` | E |
| TR-02 | ✔ | `isCartReservation`: not activity and status ∈ {abandoned, awaiting_payment}. A cart shows only Resume (if `canResumeCart(startDate)`) and Delete (hide). | `abandonedCart.ts:18-26`; `reservationsHistory.tsx:832-935` | — | `abandonedCart.test.ts` | — |
| TR-03 | ✔ | Vehicle cancel pill when status ∉ {cancelled, cancelled_agency, declined, failed, completed} (so **includes** `no_show`, `broadcast`, `pending_validation` …). Modal: a reason is required from 5 keys; note ≤500; `hoursUntil = (new Date(startDate) − now)/3.6e6` (**startDate only, no pickupTime**); ≤24 → critical, ≤48 → warning → `alertAnswers` sent. `PATCH /api/reservations/:id/client-cancel {reason, note?, alertAnswers?}` with an explicit Bearer. `!data.success` → message. `data.refund && reason !== 'no_online_payment'` → outcome step (released / pending / refunded pct / none). Button label is the literal `"Confirmer l&apos;annulation"` (renders `&apos;`, a legacy bug). Activity cancel: `window.confirm('Annuler cette réservation ?')` → `PATCH /api/client/activity-reservations/:id/cancel`, error → `alert`. Activity cancellable when status ∉ {cancelled, completed, no_show}. | `CancelReservationModal.tsx:54-249`; `reservationsHistory.tsx:627-634, 739, 812-819, 979-987` | — | none | C, E, L |
| TR-04 | ✔ | Extend pill when status ∈ {pending, confirmed} and `!extensionRequested`. Modal: date range `returnDate+1 .. returnDate+30` (local `setDate`), time default `reservation.returnTime \|\| '18:00'`. Preview `newPrice = round(total + total/currentDays × ceil((new−oldReturn)/day))`, `currentDays = ceil((return−start)/day)`. Submit: `POST ${BASE_URL}/api/reservations/:id/request-extension {newReturnDate: date.toISOString().split('T')[0] (UTC, D20), newReturnTime, reason}`. Toasts FR. "Extension Pending" pill when `extensionRequest.status==='pending'`. | `ExtendReservationModal.tsx:15-105, 107-118`; `reservationsHistory.tsx:517-523, 968-977` | `currentDays = 0` → Infinity price. react-datepicker's selected time-of-day decides the shift (S2) | none | U (TZ), C, E, L |
| TR-05 | ✔ | Delete cart → confirm dialog → `PATCH /api/reservations/:id/hide` → refetch; error → `cart.errors.delete` on that card. | `reservationsHistory.tsx:609-625, 1123-1160` | — | none | E, L |
| TR-06 | ✔ | Vehicle voucher (status confirmed/completed and `voucher.code`): `GET /api/reservations/:id/voucher.pdf` blob → `bon-reservation-${code}.pdf`. Activity voucher: `/api/client/activity-reservations/:id/voucher.pdf` → `cardnd-voucher-${code}.pdf`. Error → `alert` (FR). | `reservationsHistory.tsx:636-666` | — | none | E |
| TR-07 | ✔ | Vehicle completed = `status==='completed' && returnDate < now`. Activity completed = `completed`, or `confirmed && slotDate < now`. The review pill only when completed; disabled "submitted" when rated; a muted disabled pill otherwise. "Contacter l'agence" when `confirmed` and an agency thread exists for the reservation. | `reservationsHistory.tsx:529-537, 939-966` | — | `clientRatings.test.ts`, `reviewsSummary.test.ts` | E |
| TR-09 | NEW | `activityPaidLabel`: payment `succeeded\|requires_capture` with amount > 0 → `formatAmount(amount, currency)`; else `` `${totalPrice} MAD` ``. Badge: `requires_capture` → "Bloqué · non débité", else the payment method label. | `reservationsHistory.tsx:203-212, 792-797` | Hardcoded MAD (PR-13) | none | U |

| TR-08 | ✔ (out of read list) | Profile not re-audited (no pricing or date rule). Pinned by `profilePage`, `EditProfileModal`. | `profile.tsx` | — | as seeded | as seeded |

### Seed IDs outside the LOGIC read list (carried over unchanged)

| ID | St | Evidence from this audit | Owner audit |
|---|---|---|---|
| CH-01, CH-02 | ✔ | `reservationsHistory` reads `useChatInbox().conversations/openThread` (l.221, 252-257, 958-966): no second socket. | ROUTES / API |
| WL-01 | ✔ | Activity detail wishlist: `GET /api/activity-wishlist` (auth only), toggle `POST`/`DELETE /api/activity-wishlist/:id`, guests → auth modal then resume (`ActivityDetails.tsx:90-123`). `userwishlist` guests → `navigate('/authentication/register')` (l.67). | API |
| MK-01…MK-04 | ✔ | Not in this read list. | STORAGE / API |
| SEO-01…SEO-03 | ✔ | Vehicle page `Seo lang="en"` with English title/description (`listingDetails.tsx:1187-1211`): parity means the RV keeps the same inputs. | ROUTES |
| AN-01 | ⚠ | Moments pinned in §2.4: ViewContent on `car` set; Search on submit; InitiateCheckout at the top of each Pay click (CK-05); Purchase after a 2xx create (PAY-08). | this audit |
| AN-02 | ✔ | Not in this read list. | STORAGE |
| I18N-01 | ⚠ | Legacy English strings inside logic are listed in D27; the RV must use keys. | this audit |
| CUR-01 | ⚠ | Checkout posts `effectiveCurrency` and puts it in `payloadKey` (a currency switch ⇒ new reservation). The trips resume sends `currency` (**not** `effectiveCurrency`, `reservationsHistory.tsx:559`). Activity posts `effectiveCurrency`. | this audit |

### BS — booking success (new family)

| ID | St | Exact semantics | Source | Edge cases | Existing test | Test to add |
|---|---|---|---|---|---|---|
| BS-01 | NEW | Renders "Loading..." until `reservationData.car`. `created = location.state?.reservation`. Days = `computeRentalDays` on the context dates and times. Reference = `` `CD-${String(created?._id \|\| reservationData._id).slice(-6).toUpperCase()}` `` or null. Money: `total = created.totalPrice ?? context.totalPrice`; `chargedMad = payment.chargedPortionMad` (null-safe); `balance = chargedMad==null ? 0 : max(0, round(total − charged))`. The context is **not reset**. Back → push a sentinel + exit modal ("home" or stay). | `booking-success.tsx:95-296` | After a reload `created` is gone → reference from the context (`_id` is normally absent → null) | `rentalIcs.test.ts` (ICS only) | C, E |
| BS-02 | NEW | ICS: floating local times (`yyyyMMdd` from **local** date parts + `HHmm00`), default `12:00`, RFC5545 escaping, UID `${id}@cardnd.com`, file `cardnd-${reference\|\|"reservation"}.ics`. | `booking-success.tsx:38-93, 236-258` | — | `rentalIcs.test.ts` | — |

---

## 2. Formulas (client side, in computation order) and worked examples

Fixture (seed): `pricePerDay = 299.5` → `basePerDay = 300`; agency `longStayDiscounts = {enabled:true, weeklyPct:10, monthlyPct:20}`; no seasonal unless stated; `TZ=UTC` for 2.1 unless marked.

### 2.1 Vehicle estimate → `reservationData.totalPrice` (pre-fill, `listingDetails.tsx:712-774`)

```
nights   = differenceInCalendarDays(date2, date1)                 // local calendar days
extra    = (toMin(returnTime) - toMin(pickupTime)) > 60 ? 1 : 0    // parseInt on "HH" and "mm"
base     = ceil(car.pricePerDay || 0)
pct      = longStay(agencyCfg, nights).pct                         // PR-04, calendar nights
if isBike && bikeTier(nights):  raw = tier.pricePerDay * (nights + extra)
elif no seasonal intervals:     raw = base * (nights + extra)
else:                           raw = Σ_{d=date1}^{date2-1} rate(d)  +  (extra ? rate(date2) : 0)
                                // rate(d) = first iv with new Date(iv.start) <= d < new Date(iv.end) → iv.basePricePerDay
                                //           (pre-rounded at fetch: ceil(raw × (1 + commissionPct/100))), else base
total    = (!isBike && pct) ? ceil(raw * (1 - pct/100)) : raw
```

Server comparison (`resolveReservationPricing`): `days = rentalDaysForPricing(...)` (≥120 rule); the per-day price is the matrix (year-resolved) or campaign or raw `car.pricePerDay` (**not ceiled**); long-stay from the **platform** AppParam, on `days`, for cars **and bikes**; then `ceil(total)` in `splitReservationCommission`.

Case table, recomputed by reading the code. "Server" assumes a server per-day of 299.5 (legacy path, no matrix), long-stay enabled platform-wide with the same 10/20.

| # | Input | Front (code) | Seed | Server would bill | Note |
|---|---|---|---|---|---|
| 1 | 3 n, 10:00→10:00 | 300×3 = **900** | 900 ✔ | 3 d → ceil(898.5) = **899** | D1e |
| 2 | 3 n, 10:00→11:00 | 60 > 60 false → **900** | ✔ | 899 | |
| 3 | 3 n, 10:00→11:01 | 61 > 60 → 300×4 = **1200** | ✔ | 3 d → 899 | D1a |
| 4 | 3 n, 10:00→12:00 | **1200** | ✔ | 4 d → 1198 | D1e |
| 5 | 6 n, 10→10 | **1800** | ✔ | 6 d → 1797 | |
| 6 | 6 n, 10:00→13:00 | 300×7 = 2100, pct(6)=0 → **2100** | ✔ | 7 d weekly → ceil(2096.5×0.9) = ceil(1886.85) = **1887** | D1b |
| 7 | 7 n | ceil(2100×0.9) = **1890** | ✔ | 1887 | |
| 8 | 27 n | ceil(8100×0.9) = **7290** | ✔ | ceil(8086.5×0.9)=ceil(7277.85) = 7278 | |
| 9 | 28 n | ceil(8400×0.8) = **6720** | ✔ | ceil(8386×0.8)=ceil(6708.8) = 6709 | |
| 10 | 28 n, agency `enabled:false` | **8400** | ✔ | platform cfg decides (D1c/D2) | |
| 11 | 5 n, days 3–4 at 500 (intervals aligned to the test TZ) | 300+300+500+500+300 = **1900** | ✔ | server uses **campaign** intervals, not `/api/seasonal-pricing` (D1f) | In `TZ=Africa/Casablanca` with `iv.start='…T00:00:00Z'` the hits move to days 4–5 → still 1900 here, but a different set of days |
| 12 | 5 n, 10→13, date2 inside a 500 interval | 1900 + 500 = **2400** | ✔ | — | Same TZ caveat for the date2 test |
| 13 | bike 5 n, tiers {1:200,3:180,7:150} | tier 3 → 180×5 = **900** | ✔ | 5 d; long-stay not reached | |
| 14 | bike 5 n, 10→13 | tier chosen on 5 n → 180×6 = **1080** | ✔ | 6 d → tier 3 → 1080 | |
| 15 | bike 7 n, long-stay on | 150×7 = **1050** | ✔ | 7 d → 1050 then weekly → ceil(945) = **945** | D1d |
| 16 (new) | car 6 n, 10:00→11:30 (90 min) | +1 → **2100** | — | 6 d → 1797 | 61–119 min band: the front bills an extra day the server never charges |
| 17 (new) | bike 2 n, tiers {3:180} only, base 200 | no applicable tier → base×(2+0) = **400** | — | server: no applicable tier → `pricePerDay` × 2 | |

**Sidebar display (PR-15) for the same inputs:** case 6 shows **1800** ("pour 6 nuits") while checkout shows 2100. Case 3 shows 900 vs 1200. Case 12 shows 1900 vs 2400.

### 2.2 Checkout subtotal (`booking-detail.tsx:561-585`)

```
rawSubtotal   = reservationData.totalPrice || 0          // already includes the delivery fee if the delivery radio was chosen (+fee, toFixed(2))
baseCarOnly   = rawSubtotal - (rentalType==='delivery' && deliveryFee > 0 ? deliveryFee : 0)
couponDisc    = couponInfo && baseCarOnly > 0 && pct > 0 ? baseCarOnly * pct / 115 : 0   // unrounded
finalSubtotal = max(0, rawSubtotal - couponDisc)
display       = fmtPrice(finalSubtotal)                  // MAD: Intl 0 dp
posted        = String(finalSubtotal.toFixed(2))         // server ignores it
```

Worked example A: case 7 (1890), delivery fee 150, coupon 10 %.
- Delivery radio → `totalPrice = 2040`.
- `baseCarOnly = 1890`; `couponDisc = 1890×10/115 = 164.3478…`; `finalSubtotal = 1875.6521…` → shows **1 876 MAD**, posts `"1875.65"`.
- Server: 1887 → coupon `round2(1887/1.15×0.10) = 164.09` → 1722.91 + 150 = 1872.91 → ceil **1873**.
- **F1 retry** (close the modal, click Pay again): the context now holds 1875.65. `baseCarOnly = 1725.65`, `disc = 150.06`, `final = 1725.59` → shows **1 726 MAD**, a new `payloadKey` → abandon + a new reservation.

### 2.3 Online split (`paymentFlow.ts`)

- `full`: `online = finalSubtotal`, `onSite = 0`. The PaymentModal shows the intent's `payment.amount` (server).
- `commission_only`: `fee = max(0, ceil(finalSubtotal) − quote.agencyRevenue)`; `online = clamp(round(fee), 0, total)`; `onSite = total − online`.

Worked example B: case 7, no coupon, no delivery, server `netBaseSum = 1610` → quote `{totalPrice:1887, platformFee:277, agencyRevenue:1610}`.
- Front: `fee = ceil(1890) − 1610 = 280` → announces **Payer 280 MAD**, remainder 1610.
- Stripe charges the server's 277. The modal shows 277 (the intent), so the checkout and the modal disagree by 3 MAD.

With a 10 % coupon:
- Front: `final = 1890 − 164.35 = 1725.65` → `fee = 1726 − 1610 = 116`.
- Server: `1887 − 164.09 = 1722.91` → ceil 1723 → `fee = 113`.

### 2.4 Pixel values

- **InitiateCheckout** (every Pay click): `value = Number(car.pricePerDay) × computeRentalDays(...) + deliveryIfDelivery`.
  - Case 6 (6 n, +3 h): 299.5 × 7 = **2096.5**.
  - Case 3 (61 min): 299.5 × 3 = **898.5** (the pre-fill billed 4 days).
  - `contents=[{id:car._id, quantity:days, item_price:299.5}]`.
- **Purchase** (after a 2xx on `POST /api/reservations`, same `eventId` as the header): `value = finalSubtotal × 0.10`.
  - Example A: **187.565…** (float).
  - `contents=[{id:data.car._id, quantity:computeRentalDays, item_price:vehicle.pricePerDay}]`.
- **ViewContent**: `value = Number(car.pricePerDay \|\| 0)` (raw).
- **Search**: `pickup_time/return_time` default `"12:00"`, even though the URL omits them.

---

## 3. State machines

### 3.1 Vehicle checkout

```
            ┌───────────── idle (form) ───────────────────────────────────────────┐
            │  effects: delivery fetch, mode fetch, [quote if commission_only],    │
            │  extra-day alert, client prefill, default country                    │
            └──────────────┬───────────────────────────────────────────────────────┘
          Pay click / Enter │  ① trackStd(InitiateCheckout) — ALWAYS, first
                            ▼
   isSubmitting? ──yes──► return (pixel already fired)
          │no
          ▼
   validating ──fail──► idle (touched all, scroll to first invalid)
          │ok
          ▼
   amountKnown? ──no──► idle (apiError = amountPending)
          │yes
          ▼
   persist draft (totalPrice = finalSubtotal)     ← F1
          ▼
   token expired? ──yes──► logout → redirectToLogin(?session=expired&redirect=…)  (hard nav)
          │no
          ▼
   payloadKey === modal.payloadKey && modal.clientSecret ──yes──► modal (reopen same intent)
          │no
          ▼
   modal.reservationId && clientSecret ──yes──► PATCH abandon-payment (fire&forget)
          ▼
   creating reservation (isSubmitting=true, full-screen loader)
     ├─ 503 ─────────────► error (apiError = server msg | "Devise temporairement indisponible…") ; orphan (F7)
     ├─ other error ─────► error (apiError = server msg | reservationFailed)
     ├─ zeroFee ─────────► success (navigate bookingSuccess, state.reservation)  [paidRef NOT set]
     ├─ no clientSecret ─► error (generic reservationFailed; "clientSecret manquant" never shown)
     └─ ok ──────────────► intent stashed {reservationId, clientSecret, intentId, amounts, payloadKey}
                            ▼
                         modal (PaymentModal open) — leaveStage = "unpaid"
                            ├─ close ✕ ─► LeaveCheckoutDialog → stay | leave(close modal, context kept)
                            ├─ stripe error ─► modal (retry same intent)
                            └─ complete ─► finalize (POST /payments/finalize, errors ignored)
                                             ▼
                                          paidRef=true → success (navigate, state.reservation = createdReservationRef)
  Browser back while armed ─► LeaveCheckoutDialog → stay (re-push sentinel) | leave (history.back)
  Tab close / reload while armed ─► native beforeunload prompt
```

**Edge.** After `zeroFee`, the guard may still be armed (stage `form`). The sentinel entry stays in history, so the first Back from the success page lands on the checkout URL again. That is the legacy behaviour: pin it, do not fix it.

### 3.2 Activity eligibility (`ActivityEligibilityRequest.tsx`)

```
(option.eligibilityPolicy.enabled = false) ─► not rendered; parent eligibility stays {requested:false} (initial state)

selection key K = [activityId, optionId, enabled, date, {adults,children,infants}]
on K or authenticated change:
   remembered = localStorage["activity-eligibility:"+K]
   requested  = enabled && (wanted || remembered)        // `wanted` carries over from the previous K
   reset: request=null, free=0s, busy=false, error=''
   emit {requested, grantId:null}                        ← a selection change after a grant ⇒ BLOCKED
   if remembered && authenticated: GET /api/client/activity-eligibility/:id
        ok   → request=data; emit {requested:true, grantId: approved && !reservation ? id : null}
        fail → remove storage key (stays blocked if wanted)

none ──check──► wanted (form: free counts ≤ party per class, ≥1 > 0, proof required)
wanted ──send (not authed)──► onLogin() (auth modal; NO auto-resume of send)
wanted ──send (authed)──► POST /api/client/activity-eligibility → if K unchanged: store id, request=data
request.status: pending ──refresh──► GET → pending | approved (grant) | rejected
approved && !reservation ─► granted (payment unblocked, quote with grantId via axiosInstance)
rejected | used (reservation set) ─► "newRequest" → clear storage, request=null, emit {true,null}
uncheck ─► remove storage; emit {requested:false, grantId:null}
reload ─► same K ⇒ remembered ⇒ resume (authed) or blocked until login (unauthed)
```

Parent gate: `(!requested || grantId)` both for enabling the quote and for `canSubmit`.

### 3.3 Trips cart resume

```
row isCart ─► canResumeCart(startDate)? ─no─► "expired" notice + Delete only
          └yes─► Resume ─► resumingId=id ─► PATCH resume-payment {currency}
                 ├─ zeroFee || !clientSecret ─► refetch
                 ├─ ok ─► PaymentModal (holdUntilConfirmation, no amountOnSite)
                 │        ├─ close ─► close + refetch (cart remains)
                 │        └─ paid  ─► close + refetch
                 └─ error ─► cartErrors[id] = errors[resumeErrorKey(code)]
                             ; refetch unless key ∈ {generic, rateUnavailable}
Delete ─► confirm dialog ─► PATCH hide ─► refetch | errors.delete on card
```

---

## 4. Client vs server divergences (D-register input)

| D | Front | Server | Inputs that make them differ | Status |
|---|---|---|---|---|
| D1a | extra day at > 60 min (`listingDetails.tsx:723`) | ≥ 120 min | 3 n, 10:00→11:01 → front 1200 / server 899 | **Confirmed** l.645, 723 vs `back/utiles/rentalDays.js:34` |
| D1b | tier from calendar nights (l.422-432) | tier from billable days (`reservationController.js:207`) | 6 n +3 h → front 2100 / server 1887 | **Confirmed** |
| D1c | per-agency `agency.longStayDiscounts` (l.479) | platform AppParam (`configService.js:48-57`) | agency field absent → front never discounts | **Confirmed** |
| D1d | bikes: no long-stay (l.755 `!isBike`) | bikes discounted (`reservationController.js:206-210`, no exclusion) | bike 7 n → 1050 / 945 | **Confirmed** |
| D1e (new) | `ceil(pricePerDay)` per day | raw per day, `ceil` on the total | 299.5×3 → 900 / 899 | Proposed |
| D1f (new) | seasonal from `GET /api/seasonal-pricing` (agency, brand, subBrand) + `commissionPct`; base price `car.pricePerDay` | campaign intervals (`buildCampaignIntervals` by city/brand/sub) → matrix (year-resolved) → legacy | any matrix/year override or campaign | Proposed |
| D1g (new) | min-days on calendar nights; vehicle `minRentalDays` only | `max(platform, matrix.minRentalDays ?? vehicle)` on **billable days** | min 3, 2 n + 3 h → front blocks, server accepts. Matrix min 5, car cached 3 → front allows 3, server rejects | Proposed |
| D1h (new) | delivery = `agency.deliveryPrice` if enabled | matrix `deliveryFee` → agency → 0, and 0 if `freeCityDelivery` | free city delivery on → front adds the fee, server doesn't | Proposed |
| D4 | quote only under `commission_only` | — | — | Confirmed l.281-285 |
| D6 | coupon `baseCarOnly × pct / 115`, unrounded, on the **front** total after long-stay | `round2(serverTotal/(1+rate) × pct/100)` | any non-15 % rate; any estimate error | **Confirmed** l.578-583 vs `reservationController.js:586-591`. Mobile takes % of `totalBase` **before** long-stay (third variant) |
| D18 | coupon compounding + new reservation per retry (F1) | server recomputes from scratch, so the charge is right; the display and reservation churn are wrong | any coupon + close modal + Pay | Proposed: RV derives `finalSubtotal` from an un-mutated base; keep writing the same storage shape. Owner: fix-in-RV or parity |
| D19 | delivery folded into `totalPrice` by the radio | server adds its own fee | agency fetch fails while delivery is selected | Proposed: RV derives `subtotal = estimate + fee` (never mutates); legacy unchanged |
| D20 | `toISOString` dates (F3) | server reads Y-M-D as UTC date | any user in UTC+x, worst 00:00–01:00 | Proposed: RV uses a local `ymd()` everywhere (`formatDateLocal` exists l.910-915). Behaviour change → owner |
| D21 | edit modal: cars endpoint for bikes, proportional repricing, no min-days | server reprices fully | bike edit; seasonal / long-stay crossings | Proposed: RV calls the quote (if D1) or re-runs the estimate; owner |
| D22 | — | `/quote` requires a client JWT | guest under commission_only; guest on the vehicle page | Proposed: D1 must gate the quote call on `isAuthenticated`; guests keep the «Estimation». The checkout guest + commission_only block is legacy behaviour (pin it) |
| D23 | sidebar total ≠ pre-fill total | — | extra day; seasonal + long-stay | Proposed: superseded by D1 (quote) if approved; else pin both |
| D25 | 503/502 orphan reservation not tracked | returns `data: reservation` | currency outage | Proposed: RV stores `resp.data.data._id` on 503 so the next attempt abandons it; owner |
| D26 | activity: close modal = lose intent; dead promo/special-requests | — | retry after closing | Proposed: parity in RV (pin it); a fix is a separate decision |
| D27 | English / hardcoded strings in legacy logic (AV-02 messages, "Required", "Extend Reservation", "Extension Pending", "Vehicle not found", en-US dates, `${n} MAD`, `&apos;` literal) | — | — | DEFAULT: RV views use i18n keys + `formatPrice`; the domain functions return **keys/codes**, never strings |
| D28 | `isBike` twofold (F9) | auto-detects car→bike | `engineCC: null` | Proposed: domain exposes both predicates verbatim; owner may unify |
| D29 | `redirect` not validated; `redirectTo` vs `redirect` | — | crafted link | Proposed: RV `useLoginForm` keeps both params; owner decides on validation |
| D30 | `freeDelivery` sent, `delivery` read (F11) | — | advanced filter | Proposed: parity (RV keeps the same query keys); fix later |
| D31 | InitiateCheckout fired before the guards, once per click | — | double click | DEFAULT parity (AN-01) |
| D32 | AuthGate marketing consent pre-checked `true` | — | — | Owner (compliance); parity by default |
| D33 | money rules inside JSX handlers (F18) | — | — | Process decision for GUARDRAILS §1.2, see §6 |

**Spec fixes to propose** (code is reality):

1. `specs/modules/pricing/commission-model.md`: "unified to 2 hours … per repo" → `listingDetails.tsx` still uses > 60 min (D1a).
2. `PAGE-MAP.md` `confirm` row: no chat CTA; `useCompletedReservationCheck` is not used there.
3. `DECISIONS.md` D1 §1: "guest-OK" → requires auth (D22).
4. `specs/modules/mobile/client/booking-checkout.md` invariant 9 is mobile-only; the web vehicle page has a similar 1 h rule, the web checkout 2 h.
5. `specs/modules/pricing/min-rental-days.md` "Clients must apply the same max()": web applies it on calendar nights against the vehicle value, not matrix ?? vehicle on billable days (D1g).

---

## 5. Hidden rules

| # | Rule | Where |
|---|---|---|
| H1 | Vehicle detail default times = now+1 h, `HH:mm`, unrounded, applied at **mount** when the URL lacks them. Shown as the placeholder (not in `timeOptions`) but sent to check-availability and the checkout. | `listingDetails.tsx:317-327` |
| H2 | Checkout defaults missing times to `"12:00"` in the quote, FormData, edit modal and search link; `getDefaultTime` is not used there. | `booking-detail.tsx:319-320, 406-407, 428-429, 1250-1251` |
| H3 | `parseISO('yyyy-MM-dd')` → local midnight (vehicle page) vs `new Date('yyyy-MM-dd')` → UTC midnight (searchNav initial state). | `listingDetails.tsx:312-313`; `searchNav.tsx:60-65` |
| H4 | `Math.ceil` for base/day and discounted totals; `Math.floor` only for the displayed discounted per-day price; coupon unrounded; `toFixed(2)` when written to the context or posted. | PR-03/05, PR-10 |
| H5 | `\|\| 0` fallbacks: `pricePerDay \|\| 0`, `Number(deliveryPrice) \|\| 0`, `totalPrice \|\| 0`, `longStay.pct \|\| 0`, `weeklyPct \|\| 0`; `?? 0` for `commissionPct`. | various |
| H6 | `parseInt` of times without a radix; a malformed time → NaN → `NaN > 60` false → no extra day (vehicle page). `toMin` → 0 (rentalDays). | `listingDetails.tsx:636-645` |
| H7 | Effect order that matters (`booking-detail`): delivery fetch (deps agency, dates) → mode fetch → quote (deps mode…) → extra-day alert → client prefill (overwrites `firstName`) → default country. The prefill effect runs again whenever the `client` object identity changes and clobbers a typed first name. | `booking-detail.tsx:212-493` |
| H8 | Debounces: activity quote 250 ms. Vehicle: none (the quote fires on every dependency change, with a cancel flag). | `useActivityQuote.ts:42-52` |
| H9 | Error surfaces: vehicle page → react-bootstrap "Notification" modal (English) and `alert()` for ratings. Checkout → inline `apiError`, coupon inline, `toast` unused. Activity → `alert()`. Trips → inline per card + `alert()` for vouchers. AuthGate → `toast.error`. | — |
| H10 | `getAvailableTimeOptions` filters by the **local** clock; between 23:31 and 23:59 the list is empty for today. | AV-08 |
| H11 | `ReservationContext` is never reset after success; a new pre-fill replaces the whole object (personal data is lost, PR-08). | CK-04 |
| H12 | Rating average shows `5.00` with zero reviews (`total > 0 ? avg : 5`): a rating shown as fact (D12). | `listingDetails.tsx:1544-1546` |
| H13 | Ratings fetched twice per id (two identical effects). | `listingDetails.tsx:832-835, 918-921` |
| H14 | The "agency months" block is behind `false &&` (dead) but its helpers still run. | `listingDetails.tsx:249-289, 1432` |
| H15 | `onAuthSuccess` runs a closure captured at the «Continuer» click. If the dates change while the auth modal is open (they cannot, modal is static), the old ones would be used. | `listingDetails.tsx:3345-3346` |
| H16 | The refund preview treats `pickupTime` as UTC (1 h off the Morocco wall clock), matching the backend. Do not "fix" it in RV. | PAY-12 |
| H17 | Cancel modal 24/48 h warnings use `startDate` only (UTC midnight from the server), not the pickup time. | TR-03 |
| H18 | `PaymentModal` memoizes `loadStripe` on the **first** publishable key for the page lifetime. | `PaymentModal.tsx:37-38` |
| H19 | Purchase pixel and CAPI header fire at **reservation creation**, not at payment; each retry is a new Purchase with a new event id. | PAY-08 |
| H20 | `available` is a truthy check (`if (data.available)`). | AV-02 |

---

## 6. Extraction plan per page (rv-extractor work order)

Legend: **H** → container hook (`src/rv/<id>/use<Page>.ts` or `src/hooks/...` as the plan names); **D** → pure function in `src/domain/**`; **V** → stays in the legacy view. "Move-only" per GUARDRAILS §1.2.

**D33 (process).** Blocks marked ⚑ are logic written inline in JSX attributes. Lifting them requires replacing `onChange={() => {…}}` with `onChange={handler}`. Strictly, that is a JSX change. The orchestrator must rule (proposal: allowed when the handler body moves byte-identical and the attribute keeps its name) before the extractor starts.

### Wave A

**`home` / `useVehicleSearch` — `common/searchNav.tsx`**
- H: state + URL init `55-107`, advanced URL parsing `109-143`, sync effects `151-163`, `214-219`, open-search event handler `220-306`, `handleSubmit` `316-348` (incl. `trackStd("Search")` `335-345`), `handleCitySelect` `351-370`, `clearAll` `372-383`, `clearAdvanced` `414-419`.
- D: `formatDateForAPI` `308` → `domain/dates/ymd.ts`; `getAvailableTimeOptions` `385-401` → `domain/time/timeOptions.ts` (shared with vehicle/checkout); `normalizeTransmission` `112-118`, `parseFuelDisplayList` + `FUEL_DISPLAY_MAP` `121-137`, freeDelivery parse `139-142` → `domain/search/queryParams.ts`; `renderAdvancedSummary` string build `421-430` → D returning parts (view joins).
- V: the scroll/resize/click-outside effects `146-149`, `165-211`, `dateTemplate` `432+`, all JSX.
- *Home grid, listing-grid, userwishlist, bacamepartner*: outside the LOGIC read list (no money or date rules beyond AV-05/F11). Anchor ranges for the API-driven hooks: `listing-grid.tsx` query parse `40-55`, fetch effect `378-401`, fetchers `404-505`, `buildFilterParams` `510-517` (D), `handleRentNow` `542-556` (navigates to the DEAD `/pages/booking-checkout/:id`, flag for the route auditor); `userwishlist.tsx` `30-90`; `bacamepartner.tsx` `130-250`.

**`auth`**
- `login.tsx`: H `resolveRedirect` `35-38`, session-expired effect `41-46`, `handleLogin` `48-62`.
- `signup.tsx`: H `24-60`; D `passwordRegex` `34` → `domain/auth/passwordRules.ts#signup`.
- `forgotpassword.tsx`: H `17-26`.
- `resetpassword.tsx`: H `37-80`; D regex `53` → `passwordRules#reset`.
- `AuthGate.tsx`: D `PASSWORD_RULE` `17` → `passwordRules#authGate`; D `humanizeError` `19-67` → `domain/auth/authErrors.ts` (verbatim, returns FR strings: these are existing strings, OK to keep); H `submit` `85-132` + Google handlers `417-432` → `useAuthGate`.

### Wave B

**`vehicle` — `listings/listingDetails.tsx` → `useVehicleDetail(id)`**

| Block | Lines | Target |
|---|---|---|
| auth gate state, `resumeReserveRef`, `onAuthSuccess` | 197-199, 297-302 | H |
| page state (agency, rules, modals, alt, min days, seasonal) | 202-226, 352-377, 489-491, 816-830, 924-935 | H |
| URL params + default times | 304-327 | H; `getDefaultTime` → D `domain/time/defaultTime.ts` |
| reset on id | 292-296 | H |
| `rentalNights` | 382-386 | D `estimate.nightsBetween` |
| `minRequiredNights` + platform fetch + warning effect | 392-415 | H (uses frozen `platformConfigService`) |
| `longStay` memo | 422-432 | D `estimate.pickLegacyLongStay(cfg, nights)` |
| `basePerDay`, `appliedPerDay`, `totalBase`, `totalAfter` | 435-441 | D `estimate.displayTotals` |
| `seasonalTotal` | 444-459 | D `estimate.seasonalTotal` |
| `isBike`, `bikeTier`, `bikeTierTotal`, `bikeBasePerDay` | 462-475 | D `estimate.pickBikeTier` (+ `isBikeByEngine`) |
| `getLongStayConfig` | 477-485 | D `estimate.getLongStayConfig` |
| long-stay hint effect | 493-515 | H (sessionStorage only via a storage adapter, per STORAGE.md) |
| `fetchAgencyRules` | 518-529 | H |
| `agencyRuleStatements` | 531-590 | D `vehicles/agencyRules.ts(rules, fmt)` |
| returnTime focus effect | 596-601 | V (focus side effect; keep in the view, or H with a ref) |
| `handleRentNow` | 628-649 | H; the minutes diff → D `estimate.extraDayLegacy(pt, rt)` |
| `proceedReserve` | 651-805 | H; inner `computeDayByDayTotal` 726-750 → D `estimate.dayByDayTotal`; 752-755 → D `estimate.prefillTotal`; 756-774 payload → D `estimate.buildPrefill` (returns the object; H calls `setReservationData`); 688 → D `isBikeByEngineDefined` (D28) |
| ratings submit/fetch/pagination | 837-935 | H (`useVehicleRatings`) |
| `fetchVehicleDetails` | 939-1043 | H; the interval mapping 973-980/1019-1026 → D `estimate.normalizeSeasonalIntervals(intervals, commissionPct)` |
| ViewContent pixel | 1081-1091 | H |
| `getImagesArray`, slider settings | 1099-1119 | V (presentation) / D for images if wanted |
| `getAvailableTimeOptions` | 1121-1138 | D `time/timeOptions` |
| `dateTemplate` seasonal test | 1164-1168 | D `estimate.inSeasonal(date, intervals)`; the rest V |
| time-confirm footer handlers ⚑ | 3301-3352 | H `onTimeConfirmContinue/Edit/Close` |
| alt modal props | 3445-3470 | V |

**`checkout` — `booking/booking-detail.tsx` → `useBookingCheckout`**

| Block | Lines | Target |
|---|---|---|
| state (modal, quote, errors, touched, coupon, sheet) | 67-130, 152-169 | H |
| leave guard wiring | 136-148 | H (uses the frozen hook) |
| sheet escape/overflow effect | 170-184 | V |
| delivery fetch | 212-248 | H; the 226-234 normalization → D `booking/delivery.ts` |
| mode fetch | 253-267 | H |
| quote effect | 280-356 | H; `ymd` 301-304 → D `dates/ymd` |
| extra-day alert effect | 370-389 | H; the diff → D `booking/extraDay.ts` (≥120; note it differs from the vehicle page) |
| `digitsOnly`, `localDigitsAfterCC` | 392-396 | D `booking/phone.ts` |
| `searchParams` (toISOString) | 399-414 | D `booking/listingLink.ts` (verbatim, D20) |
| edit-modal state, `openEditModal`, `checkCarAvailability` | 416-458 | H |
| client prefill + default country effects | 476-493 | H (order preserved) |
| `validateFields` | 495-551 | D `booking/validation.ts(data, {isAuthenticated, dialCode, deliveryLocation}, t)` returning errors; H applies setErrors/setTouched/scroll |
| money block | 561-605 | D `booking/coupon.ts` (`baseCarOnly`, `couponDiscount`, `finalSubtotal`) + frozen `paymentFlow`; H assembles `platformFeeMad`, `onlineSplit`, `amountKnown`, `canSubmitPayment` |
| `handleApplyCoupon` | 608-668 | H |
| `handleConfirmAndPay` | 671-845 | H; InitiateCheckout payload 673-696 → D `booking/pixels.ts#initiateCheckout`; `payloadKey` 758-770 → D `booking/payloadKey.ts` |
| field handlers | 847-908 | H; city mismatch 877-882 → D `booking/cityMatch.ts` |
| `formatDateLocal` | 910-915 | D `dates/ymd` |
| presentation derivations (title, image, deposit, places, specs) | 924-994 | D `booking/presentation.ts` or V (no money) |
| react-select style objects | 999-1081 | V |
| `policyLines`, `policyLineText`, `freeCancelNote` | 1087-1126 | H (frozen `paymentFlow`); copy formatting V |
| `renderActions` | 1131-1170 | V (reads H values) |
| `handleSubmit` | 1174-1185 | H |
| `createReservation` | 1209-1304 | H; FormData builder 1213-1272 → D `booking/formData.ts`; Purchase payload 1290-1301 → D `booking/pixels.ts#purchase` |
| `getAvailableTimeOptions` | 1306-1323 | D `time/timeOptions` |
| rental-type radios ⚑ | 1793-1811, 1834-1849 | H `selectPickup/selectDelivery`; the arithmetic → D `booking/rentalType.ts` |
| delivery address `onChange` | 1879-1886 | H |
| PaymentModal / LeaveDialog handlers | 2253-2283 | H |
| edit-modal submit ⚑ | 2308-2373 | H `submitEdit`; repricing → D `booking/editRepricing.ts` (PR-17, verbatim) |
| `#sign_in_modal` | 2474-2590 | DEAD (D10): do not extract |

**`confirm` — `booking/booking-success.tsx` → `useBookingSuccess`**
- H: exit guard effects `102-133`, `downloadIcs` `236-258`.
- D: already exported `icsEscape`, `buildRentalIcs` `38-93` (keep the exports, re-export from `domain/booking/ics.ts`); reference `161-164`, money `228-234` → D `booking/successSummary.ts`; `facts` `260-296` → V (labels) fed by H values.

### Wave C

**`trips` — `user/reservationsHistory.tsx` → `useTrips`**
- H: state `216-269`, auth redirect + fetch effects `272-289`, `hydrateVehicleRatings` `307-318`, `fetchReservations` `320-402`, paging `493-509`, handlers `483-490`, `513-527`, `548-666`.
- D: `activityPaidLabel` `203-212`, `formatDate` `404-410` (en-US, D27), `calculateDays` `412-418`, `getStatusColor` map `461-481`, `isReservationCompleted` `529-537`, action predicates `739-741`, `832-833`, `958`, `968`, `979` → `domain/trips/rules.ts`; `agencyThreadFor` `252-257` → D (pure over `conversations`).
- V: the JSX `676-1180`.
- `CancelReservationModal.tsx`: H `55-117` (`useCancelReservation`); D `hoursUntil`/severity `72-75`, outcome text selection `121-134` (return a key) → `domain/trips/cancel.ts`; `REASONS`/`QUESTIONS` stay as data.
- `ExtendReservationModal.tsx`: H `21-105`; D `calculateNewPrice`/`calculateCurrentDays` `39-61`, `minDate/maxDate/extraDays` `109-118`, the submit date `88` (verbatim toISOString, D20) → `domain/trips/extension.ts`.

**`profile`, `messages`, `reviews`**: outside the LOGIC read list (no pricing or date rules found in scope). Defer to the API/STORAGE audits.

### Wave D

**`expDetail` — `activities/ActivityDetails.tsx` → `useActivityDetail`**
- H: state `51-63`, load + canonical redirect `66-88`, wishlist `90-106`, `requireAuth`/`onAuthSuccess` `110-121`, `goToCheckout` `125-139`, times effect `143-149`, quote `154-158` (frozen hook), bounds clamp effect `183-185`, lightbox keys `194-205`.
- D: `todayISO` `40` (D20), `fmtDuration` `33-38`, `unitPrice` rule `162-167` → `domain/activities/display.ts`; `groupOk` `190-192`; gallery mode `223-229` (V or D).

**`expCheckout` — `activities/ActivityBookingCheckout.tsx` → `useActivityCheckout` + `useActivityEligibility`**
- H: preState `42-57`, state `59-99`, client prefill `108-117`, load `119-135`, next-date effect `138-154`, times effect `158-162`, option reset `191`, quote `200-208`, bounds clamp `216-218`, `handleSubmit`/`onAuthSuccess`/`createReservation` `250-340`, PaymentModal handlers `833-852`.
- D: `todayISO` `27`, `ageNumbers`/`allocation`/`allocationOk`/`questionsOk` `180-183`, `selectedAddons` `192-195`, `groupOk` `231-233`, `canSubmit` `238-248`, participants array + name split `274-281` → `domain/activities/checkout.ts`; phone utils `101-105` → `domain/booking/phone.ts` (shared).
- `ActivityEligibilityRequest.tsx` ⚑ (33 dense lines, logic + JSX on line 32):
  - H `useActivityEligibility`: lines 6-30 (state, key, storageKey, the resume effect 11-25, `update`/`send`/`refresh` 28-30) + the inline handlers on line 32 (checkbox `onChange`, newRequest `onClick`).
  - D: `valid` (l.27) → `domain/activities/eligibility.ts`.
  - V: the line-32 markup.
  - Requires the D33 ruling.

**`exp`, `expDone`**: outside the LOGIC read list (AC-08 is pinned by tests).

---

## 7. Stop-and-report items (data I cannot see / spec ≠ code)

- **S1** — The stored format of `/api/seasonal-pricing` → `data.intervals[].start/end` (date-only vs midnight-UTC ISO vs local) decides whether PR-06 shifts by a day in Morocco. **Ask `rv-api-auditor` for a real fixture**, then pin PR-06 cases 11–12 under `TZ=Africa/Casablanca`.
- **S2** — `react-datepicker` (Extend modal) time-of-day on a pick with no prior `selected`: midnight → D-1 in UTC+1; noon or the current time → correct. Determine it from a characterization test, not by reading.
- **S3** — Whether production agencies carry `longStayDiscounts` at all (if not, PR-04 never fires on the web, and D1c is the whole story). DB read needed; not done (rules forbid it).
- **S4** — Spec ≠ code, listed in §4 "Spec fixes". The specs are workspace files outside this worktree; I did not edit them.
