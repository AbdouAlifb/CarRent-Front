# CarRent-Web — conventions

The new Cardnd storefront: Vite + React 19 + TypeScript (strict) + React Router 7 + TanStack Query.
Phase 1 runs on mock data. Phase 4 wires the real backend behind the same interfaces.

## 1. Where things go

```
src/
  app/                 router, URL paths, providers, shell (header, bars, footer, menus)
    paths.ts           every URL (identical to the current site) + search ⇄ URL params
    router.tsx         routes and their shell `handle`
    shell/             AppShell, DesktopHeader, MobileTopBar, BottomNav, Footer, StickyActionBar, useShell
    state/             vehicle search, experience search, overlays, preferences (currency, language)
  design-system/       tokens, global type and motion, primitives (import from '@/design-system')
  components/          shared composites: VehicleCard, ExperienceCard, FavouriteButton
  features/<feature>/
    pages/             one default-exported page component per route
    components/        components used only by this feature
    *.module.css       styles next to their component
  services/
    domain.ts          domain types: the only data shapes pages see
    api.ts             the Api interface (one implementation per data source)
    mock/              phase-1 demo backend (VITE_DATA_SOURCE=mock)
    http/              the real API (VITE_DATA_SOURCE=http): fetch client, session, zod schemas + mappers
    queries/           React Query hooks: pages read and write ONLY through these
  lib/                 pure helpers: format (money, dates), rental (display day count, time slots), clock,
                       pricing (port of the backend price rules, for the guest estimate only)
design/                the validated mockup, its screenshots and DESIGN-SPEC.md (reference only)
```

Shared files (`app/`, `design-system/`, `components/`, `services/`, `lib/`) are owned by the lead.
Feature work stays inside `src/features/<feature>/`. If you need something shared that does not exist,
build it inside your feature and list it in your report as a promotion candidate.

## 2. Pages

- Default export, named like the file: `export default function VehiclePage()`.
- Body wrapper: `<div className="l-wrap m-page">…</div>` (the shell already renders `<main>`).
  Full-bleed sections (hero) sit outside `l-wrap`.
- Data: only hooks from `@/services/queries`. Never `fetch`, never `localStorage` (ESLint blocks both).
- Every data-driven page has **loading** (`Skeleton`, sized like the content: no layout shift),
  **empty** (`EmptyState`) and **error** (`EmptyState` with `icon="alert"` and a retry) states.
- Money: `const money = useMoney(); money(1196)` → «1 196 MAD» in the chosen currency. Amounts are MAD numbers.
- Dates: `lib/format` (`formatDayShort`, `formatRange`, `formatDays`…). ISO strings in data.
- Navigation: `paths.*` and `resultsUrl(search)` / `vehicleUrl(id, search)`. Never hand-write URLs.
- Prices shown as totals come from a **quote** (`useVehicleQuote`, `useExperienceQuote`). Never compute
  a total in a page. `lib/rental.billableDays` is for labels such as «4 jours» only.

## 3. Shell

- Each route's `handle.shell` (in `app/router.tsx`) sets universe, header centre, mobile top bar,
  active tab, bottom bar and footer. Pages do not render headers or bars.
- At runtime a page can call `useShell({ title, actions, hideBottomNav })`
  (`@/app/shell/ShellContext`) to set the mobile title (e.g. the vehicle name), the right-hand action
  (favourite, filters) or hide the bottom bar (open chat thread).
- Mobile sticky action bar: `<StickyActionBar amount caption action />` from `@/app/shell/StickyActionBar`
  (the route handle already hides the bottom bar on those pages).
- Overlays owned by the shell: `useOverlays().open('vehicleSearch' | 'experienceSearch' | 'account' | 'preferences')`.
- Toasts: `useToast().show('Ajouté aux favoris')`.

## 4. Styles

- CSS Modules next to the component (`Foo.module.css`, `import styles from './Foo.module.css'`).
  Class names in camelCase.
- **Copy values exactly from the mockup CSS** (`design/mockup/index.html`, the `<style>` block,
  lines 9–968, and the mobile rules in the `@media` blocks). The visual target is the mockup, pixel for pixel.
- Colours through tokens (`var(--c-primary)`, `var(--c-line)`…, see `design-system/tokens.css`);
  the universe (`data-universe` on `<html>`) switches them. Use a literal only where the mockup keeps
  a fixed colour in both universes.
- Breakpoints only through custom media: `@media (--sm) { … }` (≤ 767), `--md` (≤ 899), `--lg` (≤ 1080),
  `--xs` (≤ 459), `--xl-nav` (≤ 1180), `--xl` (≤ 1279), `--nav-compact` (≤ 979). See `design-system/media.css`.
- Global helpers (no module needed): `t-display t-h1 t-h2 t-h3 t-lead t-eyebrow t-small t-muted t-label t-serif t-mono`,
  `l-wrap l-section l-section-head l-row l-spread l-col l-rule`, motion `m-page m-rise m-d1…m-d4 m-lift m-lift-car m-lift-photo m-live m-live-s`.
  Mapping from the mockup: `.d`→`t-display`, `.s`→`t-serif`, `.h2`→`t-h2`, `.eb`→`t-eyebrow`, `.lead`→`t-lead`,
  `.muted`→`t-muted`, `.small`→`t-small`, `.wrap`→`l-wrap`, `.sec`→`l-section`, `.sec-hd`→`l-section-head`,
  `.row`→`l-row`, `.sp`→`l-spread`, `.hr`→`l-rule`, `.lbl-s`→`t-label`, `.rise`/`.r1`…→`m-rise`/`m-d1`…, `.lift`→`m-lift`.
- No inline `style` except a data-driven CSS variable (e.g. a tile background colour from data).
- Keyframes are global with the `rv-` prefix (`rv-rise`, `rv-heart`, `rv-radar`…). `prefers-reduced-motion` is handled globally.

## 5. Primitives (from `@/design-system`)

`Icon` (mockup icon set, `name` + `size` + `strokeWidth`), `LogoMark`, `Logo`, `Button` / `ButtonLink`
(variants `primary | lime | saffron | ghost | white`, `size="sm"`, `block`, `loading`), `IconButton` (+ `badge`),
`Badge`, `Chip` / `ChipGroup`, `Pill` (tones `lime | mint | ink | white | warn | saffron | sand`), `Segmented`,
`Toggle`, `StepButton`, `NumberStepper`, `Card`, `Rail`, `TextField` / `SelectField` / `TextAreaField`
(label inside the box, `error`, `prefix`, `suffix`; work with react-hook-form `register`), `OptionCard`,
`Checkbox`, `Alert` (`error | warn | ok`), `Avatar`, `EmptyState`, `Skeleton`, `Stars`, `Sheet`
(centred dialog / mobile sheet, focus trap, Esc), `Popover`, `Calendar`, `ToastProvider` / `useToast`.

Shared composites: `VehicleCard`, `ExperienceCard` (`@/components/cards/…`), `FavouriteButton` (`@/components/favourites/…`).

## 6. Forms

react-hook-form + zod (`@hookform/resolvers/zod`). Validation messages in French, shown under the field
(`error` prop). Submit buttons use `loading` while the mutation runs. Errors from the API (`ApiError.message`)
are user-facing French and shown in an `Alert tone="error"`.

## 7. Content rules (from the design decisions)

- French copy, taken from the mockup. No English in the UI.
- The mockup's illustrative content is not real: no fake card-number inputs (payment is Stripe Elements,
  wired in phase 4: render a clearly marked placeholder block), no «−5 % voiture/expérience» discount lines,
  no invented ratings or counts beyond what the data provides.
- Policy and refund wording comes from the data (`useRefundPolicy`), not hard-coded tiers.

## 8. Accessibility

Buttons are `<button type="button">` (or links for navigation), icon-only buttons have `aria-label`,
toggles expose `aria-pressed` / `role="switch"`, tabs and segmented controls are keyboard-operable,
images have `alt`, headings are in order (one `h1` per page), focus is visible, targets ≥ 44 px on mobile.

## 9. Checks before you report

```
npx tsc -p tsconfig.app.json --noEmit
npx eslint src
npm test
CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_SLOT=<n> node scripts/visual-compare.mjs <state ids>
```

The visual tool writes `e2e/.out/visual/<id>-<desktop|mobile>.png` (mockup left, app right) and a
`.diff.png`. Open the PNGs and compare region by region; iterate until they match. Add states for your
pages in `scripts/states/<feature>.mjs` (`export const STATES = [...]`, same shape as `scripts/visual-states.mjs`).
Mockup states are reached with `window.__dc` (see `design/README.md`).

## 10. SEO and analytics

- Every page renders `<Seo title description path … />` (`@/components/seo/Seo`) once: French title and
  description, canonical path, `noindex` on private pages (account, checkout, confirmations, auth),
  `jsonLd` where useful (vehicle `Product`/`Offer`, experience `TouristTrip`/`Product`, agency `AutoRental`,
  breadcrumbs). React 19 hoists the tags into `<head>`.
- Meta Pixel: `track(event, params, eventId?)` from `@/services/analytics` (no-op outside cardnd.com).
  PageView is automatic. Events: Search (vehicle search submit), ViewContent (vehicle loaded),
  InitiateCheckout (valid «Pré-autoriser»), Purchase (card authorised or zero-fee booking; value = server
  total × 0.10 MAD; `eventId` = the `X-Meta-Event-Id` sent with the reservation), Lead (partner request sent).

## 11. Working in parallel on shared files

Several engineers may work at the same time. In shared files (`src/services/**`, `src/app/**`,
`src/components/**`, `src/design-system/**`), change only with small, targeted edits (the Edit tool),
never by rewriting a whole file; re-read the file if an edit is refused because it changed. Add new
Api methods in their own clearly commented block, implement them in both `services/http` and
`services/mock` (mock mode must keep working), and add their query hooks in `services/queries`.
