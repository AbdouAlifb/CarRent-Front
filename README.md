# Cardnd storefront (CarRent-Front)

The Cardnd storefront: car and motorbike rental and experiences in Morocco, live on `cardnd.com` since 2026-11-03.
Built as the redesign «CarRent-Web», a clean rebuild of the legacy storefront in the validated «Route Vive» design,
on the same URLs. The legacy CRA site is frozen on branch `legacy-web-client` (rollback reference only).

- Vite 7 · React 19 · TypeScript (strict) · React Router 7 · TanStack Query · CSS Modules
- react-hook-form + zod for forms · Stripe.js (card step) · socket.io-client (live chat)
- Vitest for unit and API tests · Playwright (Chromium) for the browser flows and the visual comparison

## Status

Everything runs on the real backend (CarRent-back) behind the same data interface
(`src/services/api.ts` → `src/services/http/`). The demo data (`src/services/mock/`) still works without a backend.
Packages P1–P15 are listed in [docs/INVENTORY.md](docs/INVENTORY.md) §4; phases in [docs/ROADMAP.md](docs/ROADMAP.md).

| Area | Packages | Status |
|---|---|---|
| Every page, matched to the validated mockup | phase 1 | done |
| Real backend wiring, guest «Estimation» with parity tests | phase 4, P2 | done |
| Vehicles money path: reserve flow, checkout, Stripe card step | P1, P3, P4 | done |
| Trips: cancel, extend, rate, vouchers, carts | P5 | done |
| Account: profile edit, reviews, partner status | P13 | done |
| Results paging and old URLs | P15 | done |
| Experiences booking | P6 | done |
| Live chat, Google sign-in | P8, P7 | done |
| SEO, robots.txt, sitemap script; Meta Pixel; newsletter, app banner, consent | P10, P9, P11 | done |
| Content port: legal text, contact form, support contacts | P14 | done (legal text awaits owner sign-off) |
| English translations | P12 | done (wording to review: INVENTORY Decision 100) |
| Inventory audit and gap fixes (session expiry, storage keys, currency, pricing details, experience prices, cross-sell) | — | done: every legacy use case in [docs/INVENTORY.md](docs/INVENTORY.md) is DONE, DROP, DECIDED or SERVER |
| Launch on cardnd.com | phase 5 | done 2026-11-03, in place on the existing App Platform app: [DEPLOYMENT.md](DEPLOYMENT.md) |

Details of the wiring: [docs/BACKEND-WIRING.md](docs/BACKEND-WIRING.md).

## Run it

Node 22 (`engines.node`).

```bash
npm install
npm run dev            # http://localhost:5173
```

The app runs on demo data by default. To run it on a **local** backend (MongoDB + Redis in Docker,
CarRent-back, demo data seed), follow [scripts/local-backend/README.md](scripts/local-backend/README.md), then:

```bash
VITE_DATA_SOURCE=http npm run dev   # /api, /uploads, /static, /socket.io proxied to http://127.0.0.1:5055 (VITE_API_PROXY)
```

### On real data, read-only

To look at the real cars, photos, agencies and experiences before launch:

```bash
npm run dev:prod-readonly           # http://localhost:5173, API = https://api.cardnd.com through the dev proxy
```

The dev server then refuses every request that could change something on the real backend (403 `READ_ONLY`,
logged as «[lecture seule] bloqué» in the terminal; the app says «Mode lecture seule…»): bookings, payments,
messages, reviews, favourites, profile edits, sign-up, password e-mails, contact form, newsletter. Reading pages,
signing in with e-mail and password, and price quotes go through (`scripts/dev/readOnlyGuard.mjs`). The lock is on
for any non-local `VITE_API_PROXY`; only `VITE_API_READONLY=false` turns it off, so never set that against
production. Google sign-in and the Meta Pixel stay off on localhost.

A production build on the same local backend (the preview server proxies like the dev server):

```bash
VITE_DATA_SOURCE=http VITE_API_SAME_ORIGIN=true npm run build && npm run preview   # http://localhost:4173
```

For a real Stripe **test-mode** payment, export `STRIPE_SECRET_KEY=sk_test_…` and `STRIPE_PUBLISHABLE_KEY=pk_test_…`
before starting the local backend (see [scripts/local-backend/README.md](scripts/local-backend/README.md)).

Useful demo switches (demo data only):

| URL parameter | Effect |
|---|---|
| `?as=guest` | start signed out (the demo starts signed in as a sample client) |
| `?mode=commission_only` | the «online part + rest at the agency» payment mode |

`VITE_FIXED_TODAY=2026-10-23 npm run dev` pins today's date to the mockup's (same dates as the screenshots).

## Checks

```bash
npm run typecheck      # TypeScript
npm run lint           # ESLint (also blocks fetch/localStorage outside src/services)
npm run i18n:check     # no hard-coded French outside the message catalogues (CONVENTIONS §12); `-- <path>` checks one area
npm test               # unit tests; the pricing parity table runs when CarRent-back is found (BACKEND_DIR, else ../CarRent-back)
LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api   # every Api method against the seeded LOCAL backend (skipped without LOCAL_API_URL)
npm run build          # production build in build/ (+ prerendered pages: head and body, INVENTORY Decision 113)
npm run visual         # mockup vs app, every screen, desktop + mobile → e2e/.out/visual/
```

`npm run test:api` refuses any `LOCAL_API_URL` that is not localhost. Its account tests also read `BACKEND_DIR`
(default `../CarRent-back`).

`npm run visual` needs a Chromium for Playwright: `npx playwright install chromium` once
(or `CHROMIUM_PATH=/path/to/chromium npm run visual`). Each state produces
`<id>-desktop.png` / `<id>-mobile.png` (mockup left, app right), a `.diff.png`, and `summary.json`.
Last full run (2026-11-03): 88 captures; median 0.45 % of pixels differ from the mockup (76 captures with a mockup
screen; the content pages have none). The few states above 5 % differ on purpose: real support links instead of the
mockup's chat button, no «−5 %» discount claims, the server's reset code field, voucher PIN and PDF link, and the
legacy footer links and newsletter (INVENTORY §5). Run it on a quiet machine: under heavy load a capture can be taken
mid-render and score high once; rerun that state alone.

### Browser flows

Plain Node scripts that drive Chromium against the **local** backend (running and seeded:
[scripts/local-backend/README.md](scripts/local-backend/README.md)). They fail on an assertion, a console error or an
unexpected HTTP error, and write screenshots to `e2e/.out/`.

```bash
# the app started with VITE_DATA_SOURCE=http npm run dev
APP_URL=http://localhost:5173 node scripts/local-backend/flows.mjs   # search, vehicle, sign-in, checkout, trips, profile, messages…

# these start their own Vite servers (http and mock modes; MODES=http or MODES=mock for one)
node e2e/payment-flows.mjs       # money path: reserve, checkout, card step (fake Stripe.js), resume, zero fee
node e2e/account-flows.mjs       # trip actions, account, results paging, old URLs (data: e2e/account-fixtures.cjs)
node e2e/experience-flows.mjs    # experience booking (data: e2e/experience-fixtures.cjs)
node e2e/session-flows.mjs       # expired session (never a guest booking), legacy keys at boot, currency fallback

# live chat, Google (stubbed), newsletter, banner, consent, head tags: start two servers first
VITE_DATA_SOURCE=http REACT_APP_GOOGLE_CLIENT_ID=e2e-client-id.apps.googleusercontent.com npx vite --port 5183
VITE_DATA_SOURCE=mock npx vite --port 5184
APP_URL=http://localhost:5183 MOCK_URL=http://localhost:5184 node e2e/platform-flows.mjs

# English (P12): language switch, persistence, <html lang>, shell, content, auth, formats; same two kinds of servers
VITE_DATA_SOURCE=http npx vite --port 5300
VITE_DATA_SOURCE=mock npx vite --port 5301
APP_URL=http://localhost:5300 MOCK_URL=http://localhost:5301 node e2e/i18n-flows.mjs
APP_URL=http://localhost:5300 MOCK_URL=http://localhost:5301 node e2e/content-flows.mjs   # contact form, terms PDF, support links

# prerendered pages hydrate without error (first visit, stored English, stored EUR, signed in): serves build/ like
# App Platform (/x → x/index.html, catch-all app.html) and proxies /api to the local backend; the build reads its
# build-time data (cars, prices) from the local backend too
VITE_DATA_SOURCE=http VITE_API_SAME_ORIGIN=true REACT_APP_BASE_URL=http://127.0.0.1:5055 PRERENDER_HOME=1 npm run build
node e2e/hydration-flows.mjs
# same build: layout shift of every car landing page on a throttled phone (fails above CLS 0.1)
node e2e/cls-flows.mjs
```

Common variables: `CHROMIUM_PATH` (when Playwright's own Chromium is not installed), `LOCAL_API_URL`
(default `http://127.0.0.1:5055`), `BACKEND_DIR` (the fixture scripts, default `../CarRent-back`). `LANGS=fr` or `LANGS=en` runs one language where a script has both. `npm run e2e` (`playwright test`) has no test files: use the scripts above.

## Where things are

See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) for the folder layout and the rules every page follows.
The design reference (mockup, screenshots, spec) is in [design/](design/README.md).

## Deploy

[DEPLOYMENT.md](DEPLOYMENT.md): branches, checks, build variables, the manual App Platform deploy, verification and
rollback.
