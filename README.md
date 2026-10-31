# Cardnd web (CarRent-Web)

The new Cardnd storefront: car and motorbike rental and experiences in Morocco.
A clean rebuild of `CarRent-Front` in the validated «Route Vive» design, on the same URLs.

- Vite 7 · React 19 · TypeScript (strict) · React Router 7 · TanStack Query · CSS Modules
- react-hook-form + zod for forms · Vitest for unit tests · Playwright for the visual comparison

**Status:** phase 1 (front end on demo data) is done. The backend is wired in phase 4 behind the
same data interface (`src/services/api.ts`). See [docs/ROADMAP.md](docs/ROADMAP.md).

## Run it

Node 20.19 or newer (22 recommended).

```bash
npm install
npm run dev            # http://localhost:5173
```

Useful demo switches (phase 1 only):

| URL parameter | Effect |
|---|---|
| `?as=guest` | start signed out (the demo starts signed in as a sample client) |
| `?mode=commission_only` | the «online part + rest at the agency» payment mode |

`VITE_FIXED_TODAY=2026-10-23 npm run dev` pins today's date to the mockup's (same dates as the screenshots).

## Checks

```bash
npm run typecheck      # TypeScript
npm run lint           # ESLint (also blocks fetch/localStorage outside src/services)
npm test               # unit tests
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
