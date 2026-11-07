# CarRent-Front (Cardnd storefront) — rules for Claude Code

The public storefront of Cardnd (cars, motorbikes and experiences in Morocco), live on `cardnd.com` since
2026-11-03. It was built as the redesign «CarRent-Web» and replaced the legacy CRA site in this repository.
Same URLs, same `localStorage` keys, same backend (`CarRent-back`), new code. The legacy site is frozen on branch
`legacy-web-client` (rollback reference only, never develop on it).
Branches: work on a branch from `master`, merge to `master`, then `master` → `production`; production is
deployed by hand on DigitalOcean App Platform. There is no staging environment. See `DEPLOYMENT.md`.

Stack: Vite 7, React 19, TypeScript strict, React Router 7, TanStack Query 5, zod 4, react-hook-form, CSS Modules,
Vitest, Playwright (plain Node scripts in `e2e/`). Node 22 (`engines.node`).

## Read before changing anything

1. `docs/CONVENTIONS.md`: binding. Folder layout, pages, shell, styles, forms, SEO and analytics, translations (§12),
   parallel editing in shared files (§11), checks (§9).
2. `docs/INVENTORY.md`: every use case of the legacy site (235 rows) → the new file that does it, and §5, the
   numbered decisions (1–116). If you change a behaviour, update its row; a product choice gets a new decision.
3. `docs/BACKEND-WIRING.md`: which endpoint each `Api` method calls and how responses are mapped.
4. `DEPLOYMENT.md`: how a change reaches production. `docs/ROADMAP.md`: what is done and left.
   `docs/LAUNCH-CHECKLIST.md` is the historical go-live plan (still the reference for CSP, cache and SEO checks).
5. `docs/legacy-audit/`: how the legacy site behaves (LOGIC, API, STORAGE, ROUTES), with legacy file references.
6. The workspace rules in `../CLAUDE.md` and the specs in `../specs/` also apply (French UI, never touch the
   production database, read before editing, update the spec of a module whose logic you change).

## Architecture in one breath

Pages (`src/features/<feature>/pages`) → hooks in `src/services/queries` → the `Api` interface (`src/services/api.ts`)
→ two implementations: `src/services/http` (the real backend, zod-validated mappers into `src/services/domain.ts`)
and `src/services/mock` (demo data). `VITE_DATA_SOURCE=mock|http` picks one (http when `REACT_APP_BASE_URL` is set).
Pages never `fetch` and never touch `localStorage` (ESLint blocks it). A new `Api` method goes in its own commented
block and is implemented in **both** http and mock.

## Invariants — do not break these

- **Money:** the server is the source of truth for every price and total. The guest «Estimation» comes only from
  `src/lib/pricing` (a port of the backend's `resolveReservationPricing`, held by parity tests). Never compute a total
  in a page.
- **Booking:** reservation first, then the Stripe card step, then finalize. A retry or a closed card sheet never creates
  a second reservation. An expired session never sends a booking as a guest (it goes to sign-in and comes back).
- **Legacy compatibility:** URLs (`src/app/paths.ts`), legacy query keys and storage keys (`jwt_token`, `auth_client`,
  `appBannerDismissed`, `cardnd_payment_popup_count`, `marketing_modal_shown`…) stay identical, so signed-in users
  stay signed in after the switch and old links keep working.
- **Language:** French first. English exists only through the typed catalogues (`src/i18n`, `src/features/*/i18n`);
  `npm run i18n:check` must report 0. No hard-coded user-facing string in components, in either language.
- **Design:** the reference is the validated mockup in `design/` (pixel-close). `npm run visual` compares every state;
  a deliberate difference is written down as a decision.

## Data safety

- Tests and flows run against the **local** backend only (`scripts/local-backend/`, API on `127.0.0.1:5055`, fake keys).
  Scripts refuse non-local targets; keep it that way.
- `npm run dev:prod-readonly` is the only way to look at production data from a laptop. Its dev-server lock
  (`scripts/dev/readOnlyGuard.mjs`) lets through reads, e-mail sign-in and price quotes, and refuses everything else
  with 403 `READ_ONLY`. Never set `VITE_API_READONLY=false` against production; never widen the allowlist with a call
  that writes.
- Never read or print `.env` values (variable names only). Never commit credentials.
- Do not modify `CarRent-back` as part of storefront work unless the owner asks; list backend findings instead.
- No push, deploy or DNS change without the owner's explicit go.

## Checks before every commit

```bash
npx tsc -p tsconfig.app.json --noEmit && npx eslint . && npm test && npm run i18n:check && npm run build
LOCAL_API_URL=http://127.0.0.1:5055 BACKEND_DIR=../CarRent-back npm run test:api     # local backend running
```

Then the browser flows of the area you touched (`e2e/*-flows.mjs`, `scripts/local-backend/flows.mjs`; see each
script's header and `README.md`), and `npm run visual -- <state ids>` for UI changes. Last full run (2026-11-03):
348 unit, 87 API and 131 browser flows green; visual median 0.45 %.

## Fixing a reported problem

1. Reproduce it in the right mode: demo (`npm run dev`), local backend (`VITE_DATA_SOURCE=http npm run dev`) or
   production read-only (`npm run dev:prod-readonly`).
2. Find the INVENTORY row and the code; write a failing test (unit, mapper, integration or browser flow).
3. Fix, in French and English if text is involved (both catalogues).
4. Run the checks above; update the INVENTORY row (and a decision for a product choice), `docs/BACKEND-WIRING.md` for
   an endpoint change, and the workspace spec if business logic changed.
5. Commit with a clear message. Do not push unless asked.

## Known gotchas

- The seed's dates are relative to the day it ran: after midnight a booking integration test can fail on a date that
  is one day off. Run `npm run seed:local` again (local database only).
- Under heavy CPU load a visual capture can be taken mid-render and score high once: rerun that state alone.
- Converted TSX must keep the text-node split of the original JSX (CONVENTIONS §12): `npm run format` (Prettier) can
  insert `{' '}` and move French text by a sub-pixel. Check the visual states after formatting.
- e2e scripts start their own Vite servers on fixed ports (payment 5180/5181, account 5290/5390+, experiences 5195/5196; most accept port overrides, see their headers);
  stop stray servers before rerunning.
- The CarRent-back checkout used by the local stack is whatever branch is checked out next to this repo. Production
  runs the `digitalocean-production` line; test on it when the difference matters.
