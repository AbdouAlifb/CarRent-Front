# Roadmap

| Phase | What | Status |
|---|---|---|
| 1 | Front end on demo data: design system, shell, every page, matched to the mockup | **done** |
| 2 | Owner test on the laptop (`npm run dev`), feedback round | next |
| 3 | Use-case inventory: every behaviour of the current site, mapped to the new app (keep / server does it / drop), owner sign-off | |
| 4 | Wire the backend: `services/http` implements `Api` with the real endpoints; Stripe, Google sign-in, chat socket, pixel, SEO | data **wired** ([BACKEND-WIRING.md](BACKEND-WIRING.md)); Stripe, Google, socket, pixel, SEO next |
| 5 | Launch on a subdomain, then switch cardnd.com; rollback = switch back | |

## 1. Page coverage

Source: the route audit of the current site (`CarRent-Front-rv/docs/route-vive/audit/ROUTES.md`: 74 registrations, 32 LIVE).

| Current URL (unchanged) | New page | Mockup screen |
|---|---|---|
| `/` | vehicles/HomePage | 01, 02 |
| `/listings/listing-grid/:categorySlug?` | vehicles/ResultsPage | 03, 04 |
| `/listings/listing-details/:id` (cars and bikes) | vehicles/VehiclePage | 05 |
| `/pages/booking-detail/:carId` | booking/CheckoutPage | 06, 07 |
| `/pages/booking-success` | booking/ConfirmationPage (`?id=`) | 08, 09 |
| `/user/reservationsHistory` | account/TripsPage | 10, 23 |
| `/user/user-wishlist` | account/FavouritesPage | 11 |
| `/user/user-profile/profile` | account/ProfilePage (+ account menu in the shell) | 12, 24 |
| `/user/user-messages` | account/MessagesPage | 13 |
| `/user/user-reviews` | account/ReviewsPage | — (profile patterns) |
| `/activities/:categorySlug?` | experiences/ExperiencesPage | 14, 15 |
| `/activities/:citySlug/:activitySlug/:publicId`, `/activities/details/:id` | experiences/ExperienceDetailPage | 16 |
| `/activities/checkout/:id` | experiences/ExperienceCheckoutPage | — (checkout patterns) |
| `/activities/booking-success/:id?` | experiences/ExperienceBookedPage | 17 |
| `/activities/*` when activities are off | redirect to `/` (ActivitiesGuard) | — |
| `/authentication/login`, `/register`, `/forgot-password`, `/reset-password` | auth/* | 18–21 |
| `/join-us` | partner/PartnerPage | 22 |
| `/pages/aboutUs`, `/pages/faq`, `/pages/terms-condition`, `/pages/privacy-policy`, `/contact-us` | content/* | — |
| `/blog`, `/blog/blog-details/:blogId` | content/BlogPage, BlogPostPage | — |
| `/pages/agency/:agencyName` | agency/AgencyPage | — |
| `*` | content/NotFoundPage (the current site redirects to `/`: decision 9) | — |
| `/sitemap.xml`, `/robots.txt` | static files in `public/` (copied in phase 4) | — |

Not rebuilt (DEAD in the audit: template demos, shadowed routes, test pages): `/Yacht`, `/Motors`,
`/pages/booking`, `/pages/booking-addon`, `/pages/booking-checkout(/:carId)`, `/pages/payment-test`,
`/pages/invoice-details`, `/pages/our-team`, `/pages/testimonial`, `/pages/coming-soon`,
`/pages/error-404|500`, `/pages/maintenance`, `/listings/listing-map`, `/blog/blog-grid`,
`/user/user-dashboard|settings|security|preferences|notifications|integration|wallet|payment|bookings|booking-*`, the calendar pages.

## 2. Phase 3 inventory (logic of the current site to map)

Sources: `audit/LOGIC.md`, `audit/API.md`, `audit/STORAGE.md` (in `CarRent-Front-rv/docs/route-vive/`).
Each line gets: **covered** (where), **wired in phase 4**, or **dropped** (owner sign-off).

Booking and money
- Server quote as the displayed total (vehicles and experiences); long-stay tiers 7 / 28 days, platform-wide
- Extra day from pickup + 2 h (server rule) and the time-confirm step («Continuer»)
- Availability check before checkout; alternatives sheet when the vehicle is taken (`AvailableCarsModal`)
- Minimum stay, seasonal pricing, bike tier prices
- Sign-in before reserving (AuthGate) and resuming the reservation after sign-in
- Draft reservation kept across reloads (`draftReservation`)
- Coupon (display `/115` today: decision D6 of the old plan)
- Payment modes `full` / `commission_only`; `POST /api/reservations` returns the Stripe intent; zero-fee path; 503 handling
- Abandon-payment call and the leave-checkout guard; resume an unpaid cart
- Cancel (refund tiers from `refundPolicyPreview`), extend, rate (vehicle and experience), hide a trip
- Experience eligibility requests, pickup picker, slots, packs and options, provider tickets resend, voucher PDF

Account and platform
- E-mail / password sign-in, Google sign-in, sign-up, forgot / reset (6-digit code), session expiry redirect
- Profile update, marketing consent (`MarketingConsentModal`), partner status in the header
- Chat: `ChatInboxContext` socket, unread badge, agency threads, support bot quick replies
- Favourites for vehicles and experiences
- Partner lead form (`/api/agencyRequests`) with upload
- Newsletter (`/api/newsletter/add`), app banner, online-payment announcement popup
- Currency and language (fr / en / ar), English translations
- Meta Pixel events (Search, ViewContent, InitiateCheckout, Purchase, Lead), SEO tags and JSON-LD, sitemap

## 3. Data the screens need from the backend

Found while building the pages. Status after the phase-4 wiring (details in [BACKEND-WIRING.md](BACKEND-WIRING.md)):

- **Done:** `Trip.vehicleId` (re-book the same car), `Cart.city`, `Message.date` (day separators),
  `Booking` driver name / pack / participants / amount due at pickup / end time, profile update,
  `PartnerLead` zone and photo upload, platform minimum rental days, `Quote.isEstimate` (guest estimate).
- Experience quote online / on-site split: the backend charges experiences online in full (no
  `commission_only` for activities), so there is nothing to split.
- **Not in the backend:** `User` licence date (profile shows «member since»), notification settings,
  the client's reviews list, support WhatsApp number and e-mail, long-stay thresholds (7 and 28 days
  are constants in the backend too), agency response time.

## 4. Decisions for the owner

1. **Pre-ticked boxes.** Terms (checkout) and marketing consent (sign-up) start unticked: pre-ticked consent is not valid. The mockup shows them ticked.
2. **No «−5 %» cross-sell lines.** Removed everywhere (no such discount exists in the product).
3. **Marketing numbers.** «Agences vérifiées dans 20 villes» is kept on the home page from the mockup; the partner page counts the cities from data. Confirm the claim or give the real figure.
4. **Licence seniority** has 4 options (less than 2 years blocks the booking); the mockup showed 3.
5. **Experience detail.** Packs and options sit in the main column, as in the mockup (not in the booking card).
6. **Vehicle page booking card** keeps the mockup's inline calendar and hour steppers.
7. **Contact page.** WhatsApp number and support e-mail are needed (placeholders today).
8. **Trips tabs** read «À venir · Terminées · À payer» as in the mockup (the old plan said «Paniers»).
9. **Unknown URLs** show a 404 page with a way back, instead of silently redirecting home.
10. **Footer** follows the mockup on wide screens and keeps the side margin below 1400 px (the mockup's footer touches the screen edges there).
