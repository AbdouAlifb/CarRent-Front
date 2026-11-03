# Route Vive — design specification

## Sources, in order of authority

1. This spec.
2. `reference.css`: the exact values from the validated mockup.
3. The clickable mockup, `mockup/index.html`. Serve it with any static server, for example `npx http-server mockup -p 8765`, and drive states with `window.__dc` (see `00-context/PAGE-MAP.md`).
4. The screenshots in `screens/desktop` (1440 px wide) and `screens/mobile` (390 × 844 px; the `--full` files are full-page captures with fixed bars hidden).

**The mockup is a visual reference, not a source of content or logic (D12).** Its prices, cars, agencies, reviews, policy wording, the "−5 % car after an experience" lines and the fake card form are illustrative. See §11.

## 1. Principles

- **Two universes, one product.**
  - *Route* (vehicles) uses forest green and lime on a cool off-white.
  - *Vive* (experiences) uses saffron and sand on a warm cream.
  - The universe switch in the header and the active route set `data-universe` on `.rv`, and every token follows.
- **App-like on mobile.** Use the floating bottom bar (Explorer · Favoris · Search FAB · Voyages · Profil), sheets instead of pages for pickers, and a sticky action bar on detail and checkout pages. On desktop, use a spacious, editorial layout with a centered universe switch.
- **Clarity at the money moments.** On every price, show what it covers, whether it is an estimate, and when the user pays what (payment-mode panel, refund tiers). Never hide a condition behind a tooltip.
- **Motion with purpose.** Entrances (`rise` staggered), state feedback (heart, bounce, toggle springs), and the "live" pulse for pending confirmation. No 3D, no parallax scroll-jacking. `prefers-reduced-motion` disables all of it.
- **French first, Moroccan context.** fr-MA formats, MAD by default, and city-centric discovery (Marrakech, Casablanca, Agadir, Fès, Tanger, Rabat…).

## 2. Tokens

See `tokens.scss`, which is binding. In summary:

| Group | Vehicles | Experiences |
|---|---|---|
| Background / surface | `#F7F9F6` / `#FFFFFF` | `#FBF6EE` / `#FFFFFF` |
| Ink / body / muted | `#0E1A14` / `#4D5A53` / `#5C6962` | `#1E140A` / `#5A4632` / `#6E5A44` |
| Lines | `#E4E9E3` · strong `#D2DBD5` | `#EADCC6` · strong `#D8C7AE` |
| Primary (buttons, links, focus) | forest `#0F4D32` (hover `#0A2E1F`) | ink `#1E140A`; links `#8F4A04`; focus `#B8650A` |
| Accent | lime `#C6F16D` | saffron `#F2A23A` |
| Tint | mint `#EDF3E3` | sand `#F4EADB` |
| Status | danger `#E2483D` · warn `#FFF4E5` / `#8A4B00` · success `#1F9D55` | same |

The other groups:

- **Radii:** pill 999, hero 36, sheet 32, card 28, vehicle/experience card 26, option 20, field 16, segmented button 12, checkbox 8.
- **Sizes:** button 52 (small 42), icon button 44, chip 42, header 84 (mobile 64), bottom bar 72, FAB 60.
- **Layout:** wrap max 1320 px, padding 40 px (16 px at ≤ 767 px); section rhythm 88 px (56 px at ≤ 767 px).

## 3. Typography

All text uses **Inter** (400–900) with `font-feature-settings: 'cv11', 'ss01'`. Accent words in headings use **Instrument Serif** italic at 1.12 em, in the universe primary colour (for example «Votre Maroc, *en liberté*»). **JetBrains Mono** is for booking references, voucher codes and PINs.

| Role | Spec |
|---|---|
| h1 (hero and page titles) | `clamp(44px, 6.4vw, 86px)` / .96 / 800 / −.045em, `text-wrap: balance` |
| h2 (sections) | `clamp(30px, 3.6vw, 48px)` / 1.02 / 800 / −.04em |
| h3 (cards) | 22 / 1.15 / 700 / −.025em |
| lead | 16 / 1.6, colour body, max 620 px |
| eyebrow | 12 / 800 / .12em uppercase, primary (exp: `#8F4A04`) |
| label (fields) | 11.5 / 700, muted |
| small / meta | 13 / 1.5 |
| button | 15 / 800 (small button 13.5) |

## 4. Layout and breakpoints

| Name | Max width | What changes |
|---|---|---|
| xs | 459 | city grid 2 columns, compact search-bar buttons |
| **sm** | **767** | **mobile shell**: the header hides, the top bar (`hm`) and bottom bar (`bn`) show; wrap 16 px; sheets become bottom sheets; the sticky `mbar` shows on detail and checkout |
| md | 899 | auth visual hidden; scrim mobile-only rules |
| — | 979 | header search-widget labels hidden; pref button becomes icon-only |
| lg | 1080 | detail and checkout pages go to one column (the booking card moves below or into `mbar`); partner grid collapses |
| — | 1180 | header universe link hidden; footer 2 columns |
| xl | 1279 | the header «Devenir partenaire» link hides (`.ptn`) |

Ports use the mixins `rv-down(sm)` and so on. **Never hard-code pixel media queries in components.**

## 5. Shell

| Part | Desktop (≥ 768) | Mobile (≤ 767) |
|---|---|---|
| Header `hd` | Fixed, 84 px, glass (`header-glass` + blur 18 px + saturate 1.4), 3-column grid: logo · **universe switch** (`sw`: Véhicules / Expériences, animated pill) · actions (links, «Devenir partenaire», pref button for currency + language, account button with avatar and unread badge). States: `over` (transparent, white text, inset 12 px on the hero), `lifted` (shadow after scroll). | Hidden |
| Top bar `hm` | — | Fixed, 64 px glass. Root pages: logo + compact universe switch or pill. Inner pages: back button + title + contextual actions (favourite, filters with count, messages). |
| Bottom bar `bn` | — | Floating: 12 px side inset, 14 px + safe-area from the bottom, 72 px tall, radius 28, glass white 94 %. Five items: **Explorer · Favoris · FAB · Voyages · Profil**. The indicator pill slides (`t0`–`t4`, spring 550 ms). The FAB (60 px, radius 22, forest with a lime icon; exp: ink with a saffron icon) opens the universe's search sheet. Badges: only unread messages, on Profil (from `ChatInboxContext`). The mockup's Voyages and favourites badges need new requests on every page, so they wait for D17. **Mini mode** on scroll down: inset 18 %, 56 px, labels hidden. `tn`: no active item. Hidden on checkout and auth pages. |
| Sticky bar `mbar` | — | On vehicle, checkout and experience detail pages: price summary (bold 19 px + 12 px caption) and the primary button (50 px). It replaces the bottom bar. |
| Footer `foot` | 4-column grid: brand + newsletter, links, cities, legal; universe-tinted | 1–2 columns; extra bottom padding for the bar |
| Overlays | `scrim` (44 % ink + blur 3 px) · `so` sheet (centered card max 960 px, radius 32, header/body/footer) · `pop` popover (account menu: top-right, 320 px, radius 26) · `toast` (ink pill, bottom-center, lime check) | `so` becomes a bottom sheet with a grab handle (`sheetUp`), full width, max 92 vh; the popover becomes a sheet |

The account menu (`24-account-menu`) for a signed-in user shows: name and email, Mes voyages, Favoris, Messages (unread badge), Profil, «Devenir partenaire» (or the partner-status state), currency and language, and «Se déconnecter». For a guest: «Se connecter», «Créer un compte», currency and language.

The search sheets are:

- **Véhicules** (`02-vehicle-search-dialog`): city list with popular cities, pickup and return calendar (`cal`, a 2-month range with a legend), and pickup and return times (`hr-box`).
- **Expériences** (`15-experiences-search-dialog`): destination, date, and participants (steppers).

They are UI only over the extracted `useVehicleSearch` / `useActivitySearch` hooks: same query keys, same defaults, same validation (minimum days, missing times).

## 6. Primitives (`src/rv/ui`) — the required list

| Primitive | Notes (mockup class) |
|---|---|
| `Button` | variants `primary`, `lime` (vehicles accent), `saffron` (exp), `ghost`, `white`; sizes `md` 52 and `sm` 42; `block`; `loading` (spinner + `aria-busy`, label kept); `disabled` (`#C3CCC6`). Hover lifts the shadow; active scales to .97. (`.btn`) |
| `IconButton` | 44 round, optional `Badge` (`.ib`, `.badge`) |
| `Chip` / `ChipGroup` | 42 px, `on` state inverts, optional count bubble; horizontal scroll with no scrollbar (`.chip`, `.chips`) |
| `Pill` | lime, mint, ink, white, warn, saffron, sand (`.pill .p-*`) |
| `Segmented` | radiogroup, arrow-key navigation; white raised `on` (`.seg`) |
| `Toggle` | 50 × 30 switch, spring knob, `role="switch"` (`.tog`) |
| `Stepper` | − / value / +, 38 px round buttons, min and max, `aria-valuenow` (`.step`) |
| `Field` | label inside the box, 16 radius, focus ring `0 0 0 3px` primary at 12 %; error state + message; prefix and suffix slots (`.fld`) |
| `PhoneField` | wraps the existing `react-phone-input-2` value semantics (the dial code is kept as today) |
| `Select`, `TextArea` | same field chrome |
| `OptionCard` | radio-card with a dot (`.opt`) |
| `Checkbox` | 24 px, radius 8 (`.chk`) |
| `Card` | 28 radius surface (`.card`) |
| `Rail` | horizontal scroll-snap list (`.rail`) |
| `Sheet` | `react-modal` engine: centered on desktop, bottom sheet on mobile, focus trap, Esc, restore focus, `aria-labelledby` (`.so`) |
| `Popover` | anchored menu, becomes a Sheet on mobile (`.pop`) |
| `ToastHost` | look of `.toast` over `react-toastify` |
| `Calendar` | range selection, two months on desktop and one scrollable on mobile; disabled days (from the hook); keyboard grid navigation (`.cal`, `.cd`, `.cal-legend`) |
| `TimePicker` | 30-minute slots grid (`.hr-box`); the values and step are the legacy ones |
| `CityPicker` | search + popular list (`.cities`, `.city`) |
| `Price` | `formatPrice` only; `estimate` (shimmer + «Estimation»), `strike`, `perDay`; `aria-live="polite"` |
| `Skeleton` | card, line and image variants |
| `Tabs` | 3-tab underline (`.tabs3`) |
| `Stars` | rating display with half stars (`.stars`) |
| `Alert` | info, warn, danger (`.alert`) |
| `Timeline` | steps with a pulse for pending (`.tline`, `.tl-i`, `.radar`) |
| `VoucherCard` | ticket with a cut-out, QR (`qrcode.react`, already a dependency), mono code (`.vou`, `.qr`, `.pinbox`) |
| `Gallery` | stage + side thumbnails on desktop; swipe with dots on mobile (`.gal`) |
| `EmptyState` | illustration slot + title + action (`.empty`, `.msg-empty`) |
| `Avatar` | initials fallback |
| `Icon` | inline SVG set copied from the mockup |
| `Img` | sized, lazy, `srcset` |
| `HighlightedText` | safe highlight (SEC-3) |

Composite cards (owned by `rv-design-system`, data-agnostic):

- `VehicleCard` (`.vc`): image, status pill, name, meta (seats · gearbox · fuel), price per day, favourite heart animation, hit area
- `ExperienceCard` (`.ec`)
- `TripCard` (`.trip`)
- `DestinationTile` (`.dest`)
- `CategoryTile` (`.tile`)

## 7. Navigation model

| Trigger | Target (routes unchanged) |
|---|---|
| Universe switch: Véhicules / Expériences | `/` / `/activities`. If `!ACTIVITIES_ENABLED`, the «Bientôt» pill and no link. |
| Bottom bar: Explorer | `/` (vehicles) or `/activities` (exp) |
| Favoris | `/user/user-wishlist` |
| FAB | the search sheet of the current universe; submit → `/listings/listing-grid?…` or `/activities?…` (legacy query keys) |
| Voyages | `/user/reservationsHistory` (guest → the guest state with sign-in, screen 23) |
| Profil | `/user/user-profile/profile` (guest → `/authentication/login?redirect=…`) |
| Vehicle card | `/listings/listing-details/:id` (+ the search params as today) |
| Book (vehicle) | the availability check, then `/pages/booking-detail/:carId` (unchanged logic) |
| Top-bar back | `navigate(-1)` when there is in-app history, else the logical parent (results → home, vehicle → results) |

## 8. Pages

Screens are `NN-name` under `screens/`. Every page also needs its **loading, empty and error** states, even where the mockup does not draw them: use `Skeleton` and `EmptyState`, with legacy messages.

### 8.1 Home — `01-home`, `02-vehicle-search-dialog`

- Hero (`.hero`, radius 36, Ken-Burns image `kb`, rotating showcase `s1`/`s2`/`s3` with progress `gb1`–`gb3`).
- h1 «Votre Maroc, *…*», ticks, and the search bar `sbar` overlapping the hero bottom (city · dates · times · Rechercher). On mobile, the search bar becomes a tap target that opens the sheet.
- Then: category tiles · "available in <city>" rail of `VehicleCard`s · "Comment ça marche" 3 steps · experiences teaser (only if `ACTIVITIES_ENABLED`) · destinations · agencies partner block · footer.
- **Data** comes from `useHomePage`: cars by city, bikes, categories, wishlist.

### 8.2 Results — `03-results`, `04-results-filters-sheet`

- Header: eyebrow (city · dates), count h1, the filter bar (`res-bar`: chips for category plus a filter button with a count), and a sort.
- Grid `vgrid` (3–4 columns, then 1 on mobile).
- The long-stay hint banner (`.longstay`) shows only when the hook says so.
- Filters sheet: the same filters as `FilterModal` / `listingsidebar` (the auditor lists them), with apply and clear.
- The empty state offers to change the dates or the city.

### 8.3 Vehicle — `05-vehicle`

- Breadcrumb, then a 2-column layout: `vd-top` gallery, title, tags and rating; `vd-side` booking card `bk` (sticky).
- Sections: specs grid; «Ce que comprend cette location» (`inc`); «Votre agence» (`agency` + `mapbox` Leaflet, using the existing map component); «Politiques» (`pol` + **tiered refund list `.refund`** from `refundPolicyPreview`, plus agency rules via `HighlightedText`); «Avis»; «Aussi disponibles à <city>» rail.
- **Booking card:** dates and times (opening the sheets), the minimum-stay hint, a price-lines breakdown (`lines`: per-day × days, long-stay discount `disc`, delivery if chosen later), `Price` total (estimate → quote under D1), and «Réserver» → time-confirm sheet → availability → the checkout or alternatives sheet.
- Bikes show the tier table (`hasTier`).
- Conflicts (`vehConflict`): unavailable-date messaging from the hook.
- **Mobile:** gallery full-bleed with swipe; the booking card content becomes a section; `mbar` shows the total + «Réserver».

### 8.4 Checkout — `06-checkout-signed-in`, `07-checkout-guest`

- `stepsbar` (Trajet · Conducteur · Paiement), then a 2-column layout: `co-main` and `co-sum`.
- The sticky summary (`cs`) shows the vehicle, dates, the price lines and the total.
- **Votre trajet:** pickup or delivery segmented control (delivery → address field + fee line).
- **Conducteur principal:**
  - signed-in → the `drvCard` summary with an edit action
  - guest → the full form (last name required). In the normal flow guests are already signed in by the vehicle page's AuthGate (`allowGuest={false}`). The mockup's `guest-box` therefore covers only the cases where the legacy checkout itself handles `!isAuthenticated`. The RV vehicle page reproduces the AuthGate step as a sign-in sheet.
  - fields and validation exactly as CK-01, including the licence seniority options
- **Paiement:**
  - the **payment-mode panel** (`.paymode`): `full` → «Vous payez la totalité en ligne»; `commission_only` → the online amount plus `onSiteRemainder` at pickup (`hasOnSite`); the copy comes from the legacy keys
  - the currency note (`curNote`) when not MAD
  - the coupon field
  - terms checkbox (with links)
  - the pay button → the **frozen PaymentModal** (Stripe Elements)

  > ⚠ The mockup's `.cardf` card-number, expiry and CVC inputs are a **placeholder and must NOT be built** (SEC-5).
- **Mobile:** the summary collapses into a top «Récapitulatif» disclosure; `mbar` = total + «Payer».

### 8.5 Confirmation — `08-confirmation-pending`, `09-confirmation-confirmed`

- `conf` hero:
  - **pending:** the `radar` pulse, «En attente de confirmation de l'agence», and the timeline `tline` (Paiement autorisé ✓ → Confirmation agence ⏳ → Bon de location)
  - **confirmed:** the voucher `vou` with QR, the reference (mono), the pickup PIN box if it exists today, and an ICS add-to-calendar
- CTA: message the agency (chat), view trips.
- The "−5 % prochaine voiture" block from the mockup appears **only if** today's product shows an equivalent offer (D12). By default, omit it.

### 8.6 Trips — `10-trips`, `23-trips-guest`

- `tabs3`: À venir · Passés · Paniers (the legacy tab mapping, TR-01).
- `TripCard`: vehicle or experience thumbnail, status pill, dates, and actions (voucher, message, cancel, extend, rate, resume payment for carts, hide).
- **Guest state:** illustration + sign-in CTA.
- The empty states per tab match the legacy messages.

### 8.7 Favourites — `11-favourites`

Two sections or tabs: Véhicules / Expériences, using card grids, with remove (heart) and an empty state.

### 8.8 Profile and account menu — `12-profile`, `24-account-menu`

- `prof-card`: avatar, name, member since.
- `prof-stats`: trip count, favourites count, using fixed-width numerals (the earlier stats-resizing bug is fixed in the mockup; keep `font-variant-numeric: tabular-nums` and fixed min-widths).
- `prof-list`: personal info (edit sheet = EditProfileModal fields), security, preferences (currency, language, marketing consent), partner status, help, and logout.

### 8.9 Messages — `13-messages-thread`

- Two-pane layout on desktop (`msg-l` list with unread dots, `msg-r` thread); a single pane on mobile with back navigation.
- Bubbles (`bub`, day separators `bub-day`), the typing indicator, quick replies (`quick`, for the bot flow) and the composer (`msg-in` + `send`).
- Empty state `msg-empty`.
- All data and actions come from the frozen chat hooks.

### 8.10 Experiences — `14-experiences`, `15-experiences-search-dialog`

- Warm universe.
- Hero «Le Maroc, *…*», the search summary, category chips (only if `ACTIVITY_CATEGORIES_VISIBLE`), and a city rows or grid `egrid` of `ExperienceCard` (from-price via `activityFromPrice`, strike via `activityCompareAt`, duration, rating).
- The «Expérience + voiture» cross-sell block **only** with the real cross-sell data and copy (`activitiesAnnouncementPopup` keys exist today).

### 8.11 Experience detail — `16-experience-detail`

- Gallery `egal`; meta (`emeta`: duration, difficulty, start time, languages); sections «Au programme», included and excluded (`ie`), meeting point, «Avis».
- Booking card `ebk`: the date strip (`days5`), «Choisissez votre formule» (options and packs, «populaire» badge), participants steppers (`ppl`: adults, children, infants as today), add-ons (`adds`), and the price from the **server quote only** (null → skeleton, never 0).
- «Réserver» → `/activities/checkout/:id` (D13).

### 8.12 Experience checkout and success — `17-experience-booked`

- Checkout follows the §8.4 patterns:
  - slot or pickup (`ActivityPickupPicker` data)
  - participants and options summary
  - the **eligibility block** (from `useActivityEligibility`, extracted from `ActivityEligibilityRequest`)
  - contact
  - the payment-mode copy
  - pay (with the payment blocked while eligibility is pending or the selection changed, AC-04)
- Success uses the `edone-hero` («C'est réservé, *…*»): voucher, provider tickets resend, add to calendar, and a «Louer une voiture» cross-link.

### 8.13 Auth — `18`–`21`

- Split layout:
  - `auth-vis`: image + brand line «Votre Maroc, *…*», hidden ≤ 899
  - `auth-card`: options (Google `gbtn`, email, «Continuer en invité» where legacy allows it) → email login → register (name, email, password with a show/hide toggle `pw`, rule checklist per D5, marketing-consent checkbox `auth-chk`) → forgot (email) → «Vérifiez votre e-mail» (`mailart`) → reset (code + new password)
- Errors `auth-err` use the legacy messages.
- `?session=expired` → an info alert at the top (AU-04).

### 8.14 Partner — `22-partner`

- `pt-hero` with a requirements card (`req`); «En 3 étapes» (`pt-steps`); «Pourquoi Cardnd» (`pt-why`).
- The form (`pt-form`) has the same fields, validation and upload (`upl`) as `bacamepartner.tsx`, sent to `agencyRequests`.
- Sent state, and an FAQ accordion.

## 9. Motion catalogue

| Keyframe (prefix `rv-` in code) | Use | Duration and ease |
|---|---|---|
| `rise` (+ `r1`–`r4` stagger delays) | card and section entrance | 600 ms, ease-out |
| `pgIn` | page enter | 450 ms |
| `kb` | hero image Ken Burns | 12–18 s, alternate |
| `s1`/`s2`/`s3` + `gb1`/`gb2`/`gb3` | hero showcase carousel with progress bars | 12 s loop |
| `popIn` / `sheetUp` / `fade` | popover and sheet / bottom sheet / scrim | 240–450 ms, ease-out |
| `heart` | favourite toggle | 450 ms |
| `bounce` | bottom-bar icon on select | 550 ms, spring |
| `pulse` / `pulseS` | live dot (vehicles green / exp saffron) | 1.8 s loop |
| `radar` | pending-confirmation ring | 2.4 s loop |
| `travel` | the "route" dot on the how-it-works track | 6 s loop |
| `rollIn` | car image entrance on cards and confirmation | 700 ms |
| `toastIn` | toast | 350 ms |
| `qrIn` | voucher QR reveal | 600 ms |
| `spin` | button loading | 800 ms linear |

Rules:

- Animate only `transform` and `opacity` (plus `width` for the progress bars).
- Loops pause when off-screen (IntersectionObserver in the primitive, or `animation-play-state` via a class).
- **Reduced motion:** global off.

## 10. Visual acceptance checklist (used by `rv-reviewer`)

- [ ] Layout grid and column behaviour match the screens at 1440 and 390 (and are sane at 360, 768, 1080 and 1280)
- [ ] Type roles, weights and tracking as in §3; the serif accent only on designated words
- [ ] Colours via tokens; universe correct for the route; contrast AA
- [ ] Radii, heights and shadows per tokens; 44 px targets on mobile
- [ ] Shell: the correct header state (over / lifted), bottom-bar indicator position, mini mode, badges, `mbar` on the right pages
- [ ] Sheets: desktop centered vs mobile bottom sheet; grab handle; focus trap; scroll lock
- [ ] Loading skeletons with no layout shift; empty and error states present
- [ ] Motion as in §9; reduced motion respected
- [ ] No mockup-only content (§11)

## 11. What must NOT be taken from the mockup

- Its JavaScript (`dc-runtime.js`, the component logic), the fake data, and the `now = 23 Oct` clock.
- The fake card inputs (`.cardf`): Stripe Elements only.
- Policy, refund and payment wording: use the legacy keys and frozen helpers. The mockup's own tiered copy merely illustrates `refundPolicyPreview`.
- Marketing numbers («−5 %», agency counts, ratings): only real data.
- Inline `style="…"` attributes present in a few mockup spots: port them to classes.
- Unprefixed class and keyframe names: there were real collisions in the mockup (`.partner`, `.g2`), so everything is CSS Modules or `rv-` prefixed.
