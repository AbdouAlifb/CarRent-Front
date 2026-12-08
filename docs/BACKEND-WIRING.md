# Backend wiring (phase 4, data layer)

`src/services/http/` implements every method of the `Api` interface (`src/services/api.ts`) against
CarRent-back. Pages did not change their data access: they still go through `services/queries`.
The demo data (`services/mock`) stays complete and is the default without a backend.

## Switching

| Setting | Effect |
|---|---|
| `VITE_DATA_SOURCE=mock` / `http` | explicit data source |
| unset | `http` when `REACT_APP_BASE_URL` is set, else `mock` |
| `npm run dev` | the app calls its own origin; Vite proxies `/api`, `/uploads`, `/static`, `/socket.io` to `VITE_API_PROXY` (default `http://127.0.0.1:5055`) |
| build | API origin = `REACT_APP_BASE_URL`, or the site's own origin with `VITE_API_SAME_ORIGIN=true` |

The choice is folded at build time: an http build carries no demo data or demo photos (6 MB less),
a mock build no http layer. Run the local backend: [scripts/local-backend/README.md](../scripts/local-backend/README.md).

## Layout

```
services/http/
  client.ts           fetch wrapper: JSON / multipart, Bearer token, 15 s timeout, zod check,
                      errors → ApiError with messages in the current language (src/i18n/errors) and codes
                      unauthorized (401/403) · not_found (404) · unavailable (429/5xx, bad response) · invalid (other 4xx) · network
  session.ts          the legacy keys: localStorage `jwt_token` and `auth_client` (shared with the current
                      site, so a signed-in client stays signed in); an expired JWT is cleared = signed out
  createHttpApi.ts    the Api object (short in-memory caches, car / bike registry, booking retry state)
  mappers/            pure functions per area: lenient zod schemas (.passthrough()) + API → domain mapping
    vehicles · experiences · bookings · account · messages · content · media · refund
lib/pricing/          front-end port of the backend's resolveReservationPricing (guest estimate)
```

Pages never call `fetch` or storage; `services/storage.ts` gained raw-key and sessionStorage helpers
(each wrapped in try/catch) for the legacy keys.

## Endpoint map

| Api method | Endpoint(s) |
|---|---|
| config.get | `GET /api/config/platform` + `GET /api/currency/rates` (fallback rates if down) |
| cities.vehicles | `GET /api/client/cars-by-city` · `GET /api/client/bikes-by-city` |
| cities.experiences | `GET /api/client/activities` (grouped by city) |
| cities.destinations | `GET /api/client/cars-by-city` + airport codes + city photos (`mappers/destinationPhotos.ts`, Decision 105) |
| vehicles.search | cars `GET /api/client/available-cars` (city, dates, times, sort, category, transmission, free delivery); bikes `GET /api/client/bikes/available` + client-side filters |
| vehicles.categories | `GET /api/categories` + city vehicles |
| vehicles.featured | `GET /api/client/available-cars` (no dates), first 8 |
| vehicles.online | city: the same `GET /api/client/available-cars?city=` list as `featured` (memoised, no extra request), all of it; country (`null`): `GET /api/client/cars-by-city`. Cheapest first, distinct `agencyId` count (landing pages, Decision 114) |
| vehicles.get | `GET /api/client/cars/:id` or `/bikes/:id` + `GET /api/client/agencies/:id` + `GET /api/agency-rules/public/:agencyId` |
| vehicles.similar | city vehicles, sorted by price distance |
| vehicles.quote | signed in: `POST /api/reservations/quote`; guest: `lib/pricing` estimate (`Quote.isEstimate`, «Estimation» badge) |
| vehicles.availability | `GET /api/client/{cars,bikes}/:id/check-availability` (local dates + times) |
| vehicles.refundPolicy | local port of the legacy refund preview (no endpoint) |
| agencies.get | `GET /api/agency/:agencyName` (the agency's cars) + `GET /api/client/agencies/:id` |
| blog.list / get | `GET /api/blogs` · `/api/blogs/:id` (404 → empty list / not found) |
| experiences.list / categories | `GET /api/client/activities?city=` |
| experiences.get | `GET /api/client/activities/:id` (ObjectId) or `/public/:publicId` |
| experiences.days | `GET /api/client/activities/:id/slots?from&to` (days in Africa/Casablanca) |
| experiences.quote | `POST /api/client/activities/:id/quote` (option, slot, time, adults/children/infants, add-ons, pickup; with a free-entry grant: authenticated) |
| experiences.slots | `GET /api/client/activities/:id/slots?from&to` (days = UTC date part, as the backend reads them) |
| experienceBooking.requestEligibility / eligibility | `POST /api/client/activity-eligibility` · `GET /api/client/activity-eligibility/:id` |
| experienceBooking.resendTickets | `POST /api/client/activity-reservations/:id/provider-tickets/resend` |
| bookings.createVehicle | `POST /api/reservations` (multipart, legacy field order, `X-Meta-Event-Id`); retry of the same booking → `PATCH /:id/resume-payment`; changed booking → `PATCH /:id/abandon-payment` then create |
| bookings.createExperience | `POST /api/client/activity-reservations` (full checkout: answers, ages, allocation, pickup, waiver, grant, currency); same checkout again → `POST /api/payments/activity-reservations/:id/intent`; another → `PATCH /api/client/activity-reservations/:id/cancel` of the unpaid one, then create |
| bookings.get | bookings created in this session + `GET /api/stats/client/reservations` (+ `GET /api/client/activity-reservations/:id` for an experience: QR token, tickets) |
| bookings.trips | `GET /api/stats/client/reservations` + `GET /api/ratings/client` + agencies |
| bookings.carts | `GET /api/stats/client/reservations` (unpaid vehicle reservations, past-dated ones included: «Dates passées») |
| bookings.cancel | `PATCH /api/reservations/:id/client-cancel {reason}` · `PATCH /api/client/activity-reservations/:id/cancel` |
| bookings.removeCart | `PATCH /api/reservations/:id/hide` |
| bookings.rate | `POST /api/cars/:carId/ratings` · `POST /api/client/activity-reservations/:id/rating` |
| favourites.list / ids / toggle | `GET/POST/DELETE /api/wishlist(/:id)` + `/api/activity-wishlist(/:id)` |
| auth.session | stored token + `GET /api/client/auth/me` |
| auth.login / register | `POST /api/client/auth/login` · `/register` |
| auth.forgotPassword / resetPassword | `POST /api/client/auth/forgot-password` · `/reset-password {clientId, code, password}` |
| auth.logout | clears the legacy keys |
| auth.google | `POST /api/client/auth/google {credential}` (Google Identity Services ID token; no credential → `unavailable`) |
| profile.stats | `GET /api/stats/client/reservations` + wishlist |
| profile.update | `POST /api/client/auth/profile/update` (changed fields: `clientname`, `phoneNumber`, `dateOfBirth`, `bio`, `removeProfilePicture`; multipart with `profilePicture`) |
| messages.threads | `GET /api/conversations/my?channel=all` + `GET /:id/messages` (never creates: a draft support thread until its first message) |
| messages.send | `POST /api/conversations/:id/messages`; draft support thread → `POST /api/conversations` first; support bot choices → `POST /:id/bot-response` (free text first hands over to an agent) |
| chat.older / chat.rate | `GET /api/conversations/:id/messages?before=&limit=50` · `PATCH /api/conversations/:id/rate` |
| marketing.accept | `PATCH /api/client/auth/marketing-consent {marketingConsent:true}` |
| live chat (services/realtime) | Socket.IO at `/socket.io` (`auth.token`): `register`, `chat:join`, `chat:typing_start/stop`; listens to `chat:new_message`, `chat:message_updated`, `chat:conversation_updated`, `chat:new_conversation`, `chat:typing`, `chat:unread_count`, `chat:join_denied` |
| messages.markRead | `POST /api/conversations/:id/read` |
| partner.submit | `POST /api/agencyRequests` (multipart: zone, phones, photo) |
| newsletter.subscribe | `POST /api/newsletter/add` |
| contact.send | `POST /api/send-email {name, email, subject, message}` (no auth): the legacy body, subject `[URGENT] ` + label when urgent, message `Téléphone: <phone>\n\n` + text when a phone is given (`mappers/content.ts` `contactBody`); 200 = received (the e-mails go out after the answer), 400 «Champs requis manquants.» → French message |
| payments.config | `GET /api/payments/config` (publishable key; mock: `provider: 'demo'`) |
| payments.finalize | `POST /api/payments/finalize {paymentIntentId}` |
| payments.resume | `PATCH /api/reservations/:id/resume-payment {currency}` (codes → `RESUME_MESSAGES`) |
| coupons.check | `GET /api/coupons/check?code=` |
| trips.cancelPreview | `GET /api/reservations/:id/cancel-preview` (vehicles; experiences show their own terms) |
| trips.cancel | `PATCH /api/reservations/:id/client-cancel {reason, note?, alertAnswers?}` · `PATCH /api/client/activity-reservations/:id/cancel` → `refund` mapped (`mappers/tripActions.ts`) |
| trips.requestExtension | `POST /api/reservations/:id/request-extension {newReturnDate (local day), newReturnTime, reason}` |
| trips.rate | `POST /api/cars/:carId/ratings` (5 criteria + comment) · `POST /api/client/activity-reservations/:id/rating` |
| trips.voucherPdf | `GET /api/reservations/:id/voucher.pdf` · `/api/client/activity-reservations/:id/voucher.pdf` (bytes, own fetch) |
| trips.toRate | `GET /api/stats/client/reservations` + `GET /api/ratings/client` (legacy home prompt) |
| reviews.list / remove | `GET /api/ratings/client` · `DELETE /api/ratings/:id` |
| account.partnerStatus | `GET /api/client/auth/partner/status` |
| agencyPay.view / checkout / portal / resend | `GET /api/billing/pay/:token` · `POST …/:token/checkout {planKey, interval}` → `{url}` · `POST …/:token/portal` → `{url}` · `POST …/:token/resend` → `{email}` (public, `auth: 'none'`; 404 `INVALID_LINK`, 410 `LINK_EXPIRED`, 409 `ALREADY_SUBSCRIBED`, 503 `BILLING_NOT_CONFIGURED`; mapper `mappers/agencyPay.ts`) |
| contractSign.view / open / sign | `POST /api/public/rental-sign/view {token}` · `POST …/open {token, code}` · `POST …/sign` multipart `{token, code, consent, points, signature}` (public, `auth: 'none'`; the token comes from the page's URL fragment and only travels in POST bodies; 404 `INVALID_LINK`, 401 `WRONG_CODE`, 423 `LINK_LOCKED`, 410 `LINK_EXPIRED`/`LINK_CANCELLED`, 409 `ALREADY_SIGNED`/`CONTRACT_CHANGED`; mapper `mappers/contractSign.ts`) |
| results.page | cars `GET /api/client/available-cars?page&limit` (20, `VITE_RESULTS_PAGE_SIZE` in tests); bikes: one page |
| results.activityCategory | `GET /api/categories` (name of an activity category id) |

## Decisions

1. **Guest prices are estimates.** `POST /api/reservations/quote` needs a session, so a guest sees the
   front-end port of `resolveReservationPricing` marked «Estimation»; the signed-in quote and the
   created reservation always come from the server. Parity is tested against the backend's own code
   (`src/lib/pricing/pricing.parity.test.ts`, 30 cases: day / week / month, late return, odd prices,
   delivery, free city delivery, bikes and tiers, matrix overrides, campaigns, minimum days): identical
   totals and platform fees, also under TZ=UTC and America/New_York. Not public, so assumed in the estimate: commission 15 %,
   no matrix delivery fee.
2. **Car or motorbike is read from the data** (engine size, gear type or model year → motorbike), never from the URL.
3. **Dates are local days.** Reservation dates are stored as UTC wall time (day = ISO date part);
   experience slots are Moroccan midnights (formatted in Africa/Casablanca).
4. **Payment failures never duplicate a booking.** A 502/503 at payment time becomes
   «paiement indisponible» (`ApiError('unavailable')` with the reservation id); retrying the same
   booking resumes that reservation, a changed booking abandons it first.
   When the server returns a Stripe client secret, the card step (`src/components/payment`, Stripe
   PaymentElement in a sheet) takes the payment; a successful create with an unpaid intent is tracked the
   same way (same booking → resume, changed → abandon). See INVENTORY decisions 39–49.
5. **Lenient parsing.** Schemas only require what the screens use and keep unknown fields; a
   response that does not fit becomes «service indisponible» (in the current language), never a crash.
6. **Errors in the interface language.** In French, server messages are shown when they are French and English
   ones are replaced; in English the server's text is never shown, our English message is (P12, INVENTORY Decision 96).
7. **Experience party.** Seats left follow the backend's capacity policy; the slot is the chosen departure
   (day + time + option) with room for the party. Ages, heights and weights are asked only where the option
   requires them, and sent then (no invented age); the lead traveller is named (INVENTORY Decisions 76–86).
8. **Ratings.** The vehicle rating endpoint wants 5 scores and a comment: the stars are sent for each
   score, the comment defaults to «Note globale : N/5».

## Backend findings (nothing changed in CarRent-back)

- Quote needs auth; the commission rate and matrix delivery fees are not public (see decision 1).
- The agency profile by name is staff-only: the page reads the agency's cars by name, then the profile by id.
- Blog routes are not mounted: the list is empty (posts can exist in the database).
- Transfer slots have capacity 1 while seats are per group: large parties may find no slot.
- Activity-level add-ons are ignored by the legacy pricing when the activity has options.
- Newsletter: duplicates answer 500 (treated as success) and the e-mail regex rejects some valid TLDs.
- A 28-day stay with the monthly discount gives a platform fee of 0.
- Partner requests: the `type` enum has no «activities».
- Cancel requires a reason (`other` by default); rating requires a comment.
- No public booked-days endpoint (the calendar cannot grey out booked days ahead of time).
- No agency response time data (the agency card hides «Réactivité»).
- Guest booking retries cannot resume or abandon (those endpoints need a session).
- Unpaid experience reservations are not shown as carts (only vehicle reservations are).
- Currency: the chosen currency is posted with vehicle and experience bookings (the server converts); display conversion stays client-side.
- Activities have no client abandon endpoint (an unpaid one is cancelled to free its seats), and
  `POST /api/payments/activity-reservations/:id/intent` does not refuse an already authorised reservation.
- Contact form (`contactController.sendEmail`): answers 200 before queueing the two Resend e-mails, so a
  delivery failure is only logged (locally, with the dummy key, both always fail); no rate limit; a
  whitespace-only field passes its presence check; it reads a `tel` field the legacy form never sent (the phone
  stays in the message); the support inbox defaults to `contact.cardnd@gmail.com` (`SUPPORT_EMAIL`), not the
  contact@cardnd.com shown on the site (Decision 27); the templates put name, subject and message into the HTML
  unescaped.

## Domain changes (services/domain.ts)

`PlatformConfig.minRentalDays`, `VehicleSummary.tierFromDays`, `Quote.isEstimate`, `ExperienceDay.times`,
`Experience.rating`, `ProfileUpdate`, `Trip.vehicleId`, `CancelReason`, `Cart.city`,
`Thread.quickReplies`, `Message.date`, `Booking` (`payAtPickup`, `driverName`, `packLabel`,
`participants`, `endTime`, `vehicleId`, `payment {clientSecret, paymentIntentId, zeroFee, amount, currency}`),
`PartnerLead.zone` / `photo`, `ContactMessage` (P14). Api: `availability(…, pickupTime, returnTime)`, `cancel(id, reason)`,
`rate(id, stars, comment)`, `profile.update`, `contact.send` (P14), `ApiError(message, code, details)`.

Pages touched (only for those fields): PriceLines, BookingCard, CheckoutSummary (estimate badge),
VehiclePage (availability with times), EditProfileSheet (profile update), ThreadView (bot quick
replies, day separators), TripCard (re-book), PartnerForm (photo), CheckoutPage and
ExperienceCheckoutPage (payment to finalise), AgencyPage (no «Réactivité» without data).

## Tests

| Command | What |
|---|---|
| `npm test` | unit tests, incl. mappers, client, session, pricing and the parity table (skipped without CarRent-back next door) |
| `LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api` | every Api method against the seeded local backend |
| `node scripts/local-backend/flows.mjs` | browser flows in http mode (search, vehicle, sign-in, checkout, experiences, trips, rating, favourites, profile, messages, sign-up, agency, password reset, mobile) |
| `APP_URL=… MOCK_URL=… node e2e/platform-flows.mjs` | live chat, Google (stubbed), newsletter, banner / consent / announcement, head tags (http and mock) |
| `node e2e/experience-flows.mjs` | experience booking (http on `e2e/experience-fixtures.cjs` data, and mock): departures, free entry, pickup, card step, voucher, favourites, head tags |
| `APP_URL=… MOCK_URL=… node e2e/content-flows.mjs` | P14: contact form (http on the local backend, legacy body; mock), terms PDF and legacy anchors, privacy, about, FAQ, support contacts on contact, confirmations and profile |

## Next wave

Remaining: booked days in the vehicle calendar (needs a public endpoint); the English pass (P12: message
catalogues, and `CONTENT_LOCALE_ENABLED` in `src/features/content/data/index.ts` for the long texts); the
owner's sign-off of the legal texts and the backend items above (INVENTORY Decisions 87–92).
