# Cardnd web (CarRent-Web)

The new Cardnd storefront: car and motorbike rental and experiences in Morocco.
A clean rebuild of `CarRent-Front` in the validated «Route Vive» design, on the same URLs.

- Vite 7 · React 19 · TypeScript (strict) · React Router 7 · TanStack Query · CSS Modules
- react-hook-form + zod for forms · Vitest for unit tests · Playwright for the visual comparison

**Status:** phase 1 (front end on demo data) is done. Phase 4 is under way: the real API is wired
behind the same data interface (`src/services/api.ts` → `src/services/http/`); Stripe, Google
sign-in and the chat socket come next. See [docs/ROADMAP.md](docs/ROADMAP.md) and
[docs/BACKEND-WIRING.md](docs/BACKEND-WIRING.md).

## Run it

Node 20.19 or newer (22 recommended).

```bash
npm install
npm run dev            # http://localhost:5173
```

The app runs on demo data by default. To run it on a **local** backend (MongoDB + Redis in Docker,
CarRent-back, demo data seed), follow [scripts/local-backend/README.md](scripts/local-backend/README.md), then:

```bash
VITE_DATA_SOURCE=http npm run dev   # /api is proxied to http://127.0.0.1:5055 (VITE_API_PROXY)
```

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
npm test               # unit tests (+ pricing parity with CarRent-back when it is checked out next door)
npm run test:api       # every Api method against the local backend (LOCAL_API_URL=http://127.0.0.1:5055)
npm run build          # production build in dist/
npm run visual         # mockup vs app, every screen, desktop + mobile → e2e/.out/visual/
```

`npm run visual` needs a Chromium for Playwright: `npx playwright install chromium` once
(or `CHROMIUM_PATH=/path/to/chromium npm run visual`). Each state produces
`<id>-desktop.png` / `<id>-mobile.png` (mockup left, app right), a `.diff.png`, and `summary.json`.

## Where things are

See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) for the folder layout and the rules every page follows.
The design reference (mockup, screenshots, spec) is in [design/](design/README.md).

## Deploy (later, phase 5)

`npm run build` produces a static site in `dist/` (single-page app: every unknown path must serve
`index.html`). The DigitalOcean build variables of the current site keep their names
(`REACT_APP_BASE_URL`, `REACT_APP_GOOGLE_CLIENT_ID`, `REACT_APP_META_PIXEL_ID`, `REACT_APP_ACTIVITIES_ENABLED`).
