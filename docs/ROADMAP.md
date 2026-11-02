# Roadmap

| Phase | What | Status |
|---|---|---|
| 1 | Front end on demo data: design system, shell, every page, matched to the mockup | **done** (`d9a8826` … `b07b3c2`, 30–31 Oct) |
| 2 | Owner test, feedback round | open: not recorded in the repo. Do it on the staging site ([LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) step 6) |
| 3 | Use-case inventory: every behaviour of the current site, mapped to the new app (keep / server does it / drop), owner sign-off | **done** ([INVENTORY.md](INVENTORY.md), `c48b8bc`: 235 rows, 86 decisions); owner sign-off open (§ What is left) |
| 4 | Wire the backend: `services/http` implements `Api` with the real endpoints; Stripe, Google sign-in, chat socket, pixel, SEO | **done** except P12, in progress (packages below; [BACKEND-WIRING.md](BACKEND-WIRING.md)) |
| 5 | Launch on a subdomain, then switch cardnd.com; rollback = switch back | not started: [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) |

## Packages (INVENTORY §4)

The scope and acceptance criteria of each package are in [INVENTORY.md](INVENTORY.md) §4.

| # | Package | Status | Commit |
|---|---|---|---|
| P1 | Vehicle reserve flow (time confirm, sign-in sheet, availability, alternatives, minimum stay) | done | `ad59284` |
| P2 | Guest «Estimation» with parity tests against the backend | done | `c48b8bc` |
| P3 | Checkout completion (country, phone, licence, coupon, currency) | done | `ad59284` |
| P4 | Stripe payment step | done | `ad59284` |
| P5 | Trip actions (cancel, extend, rate, vouchers, carts, rating prompt) | done | `ad59284` |
| P6 | Experience booking | done | `05d9569` |
| P7 | Google sign-in | done | `05d9569` |
| P8 | Live chat and support bot | done | `05d9569` |
| P9 | Meta Pixel | done | `5eb8788` (module, PageView), `ad59284` (events) |
| P10 | SEO: head tags, JSON-LD, robots.txt, sitemap script | done | `5eb8788`, `ad59284`, `05d9569` |
| P11 | Newsletter, app banner, marketing consent, payment announcement, footer | done | `05d9569` |
| P12 | English translations | **in progress** | phase A done (foundation, shell, shared components, services, content, auth, partner, agency, 404); phase B pending (vehicles + booking, experiences, account) |
| P13 | Account: profile edit, «Mes avis», partner status | done | `ad59284` |
| P14 | Content port (legal text, about, FAQ) and contact form | **done** | legal text awaits owner sign-off (Decisions 87–88) |
| P15 | Results paging and old URLs | done | `ad59284` |

Known gaps that do not block the launch (from INVENTORY and BACKEND-WIRING): the legacy tests for AC-06…AC-10 were
not in this workspace, and the ticket resend is not on the trip card (P6 note); the quote's converted amount shows
only at the card step (Decision 45); the calendar cannot grey out booked days (no public endpoint); no address search
for radius / area pickups (Decision 79).

## What is left

1. **P12** (English), in progress: phase A (foundation and shared areas, CONVENTIONS §12) is done; phase B converts
   vehicles + booking, experiences and account (`npm run i18n:check` lists what is left). P14 is done: the placeholders of INVENTORY Appendix C (contact form, legal text,
   support contacts) are gone; the legal text still needs the owner's sign-off.
2. **Launch:** [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) (GitHub, Stripe test run, backend CORS and Google origins,
   DigitalOcean staging, CSP, checks, sitemap, cutover, rollback).
3. **Owner sign-offs:** the legal text (P14), the support contacts (INVENTORY Decision 27), the decisions of §4 below,
   and INVENTORY Decisions 39–92 (made while the owner was away). List: [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) step 12.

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
| `/sitemap.xml`, `/robots.txt` | static files in `public/` (P10; the sitemap is written by `scripts/generate-sitemap.mjs`) | — |

Not rebuilt (DEAD in the audit: template demos, shadowed routes, test pages): `/Yacht`, `/Motors`,
`/pages/booking`, `/pages/booking-addon`, `/pages/booking-checkout(/:carId)`, `/pages/payment-test`,
`/pages/invoice-details`, `/pages/our-team`, `/pages/testimonial`, `/pages/coming-soon`,
`/pages/error-404|500`, `/pages/maintenance`, `/listings/listing-map`, `/blog/blog-grid`,
`/user/user-dashboard|settings|security|preferences|notifications|integration|wallet|payment|bookings|booking-*`, the calendar pages.

## 2. Phase 3 inventory

Done: the list that stood here became [INVENTORY.md](INVENTORY.md), written from the audit in
[legacy-audit/](legacy-audit/) (`LOGIC.md`, `API.md`, `STORAGE.md`, `ROUTES.md`). It has 235 rows, each with its legacy
source, the new-app file and a status (done, wire, build, server, drop, decided), the work packages P1–P15 (§4) and
86 decisions (§5). The owner's sign-off of the drops and decisions is still open.

## 3. Data the screens need from the backend

Found while building the pages. Status after the phase-4 wiring (details in [BACKEND-WIRING.md](BACKEND-WIRING.md)):

- **Done:** `Trip.vehicleId` (re-book the same car), `Cart.city`, `Message.date` (day separators),
  `Booking` driver name / pack / participants / amount due at pickup / end time, profile update,
  `PartnerLead` zone and photo upload, platform minimum rental days, `Quote.isEstimate` (guest estimate).
- Experience quote online / on-site split: the backend charges experiences online in full (no
  `commission_only` for activities), so there is nothing to split.
- **Done since:** the client's reviews list (`GET /api/ratings/client`, P13).
- **Not in the backend:** `User` licence date (profile shows «member since»), notification settings
  (the row was removed, INVENTORY Decision 57), support WhatsApp number and e-mail (constants of INVENTORY
  Decision 27, P14), long-stay thresholds (7 and 28 days are constants in the backend too), agency response time.

## 4. Decisions for the owner

The decisions taken since, while building the packages, are in [INVENTORY.md](INVENTORY.md) §5 (1–86).
Every open sign-off is listed in [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) step 12.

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
