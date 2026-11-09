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
  i18n/                translations (§12): `useT`, `translate`, the language store, the shared catalogues
    <namespace>/       common, shell, errors, labels, format, components, payment: fr.ts, en.ts, index.ts
  features/<feature>/
    pages/             one default-exported page component per route
    components/        components used only by this feature
    i18n/              the feature's own catalogue: fr.ts, en.ts, index.ts (`messages`), §12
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

Shared files (`app/`, `design-system/`, `components/`, `i18n/`, `services/`, `lib/`) are owned by the lead.
Feature work stays inside `src/features/<feature>/`. If you need something shared that does not exist,
build it inside your feature and list it in your report as a promotion candidate.

## 2. Pages

- Default export, named like the file: `export default function VehiclePage()`.
- Body wrapper: `<div className="l-wrap m-page">…</div>` (the shell already renders `<main>`).
  Full-bleed sections (hero) sit outside `l-wrap`.
- Data: only hooks from `@/services/queries`. Never `fetch`, never `localStorage` (ESLint blocks both).
- Every data-driven page has **loading** (`Skeleton`, sized like the content: no layout shift),
  **empty** (`EmptyState`) and **error** (`EmptyState` with `icon="alert"` and a retry) states.
- Text: every visible string comes from a catalogue (§12): `const t = useT(messages)`, then `t('key')`.
- Money and dates: `const f = useFormat()` (`@/app/state/preferences`), then `f.money(1196)` → «1 196 MAD»
  (en «1,196 MAD») in the chosen currency, `f.dayShort(iso)`, `f.range(start, end)`, `f.days(4)`… The component
  re-renders when the language or the currency changes. Amounts are MAD numbers, dates ISO strings in data.
  (`useMoney()` still works; the plain `lib/format` functions are for non-React code, §12.)
- Navigation: `paths.*` and `resultsUrl(search)` / `vehicleUrl(id, search)`. Never hand-write URLs.
- Prices shown as totals come from a **quote** (`useVehicleQuote`, `useExperienceQuote`). Never compute
  a total in a page. `lib/rental.billableDays` is for labels such as «4 jours» only.

## 3. Shell

- Each route's `handle.shell` (in `app/router.tsx`) sets universe, header centre, mobile top bar,
  active tab, bottom bar and footer. Pages do not render headers or bars.
  The mobile title of a route (`top.title`) is a `title.*` key of `ns.shell` (`src/i18n/shell`), translated by the bar.
- At runtime a page can call `useShell({ title, actions, hideBottomNav })` (`title` already translated)
  (`@/app/shell/ShellContext`) to set the mobile title (e.g. the vehicle name), the right-hand action
  (favourite, filters) or hide the bottom bar (open chat thread).
- Mobile sticky action bar: `<StickyActionBar amount caption action />` from `@/app/shell/StickyActionBar`
  (the route handle already hides the bottom bar on those pages).
- Overlays owned by the shell: `useOverlays().open('vehicleSearch' | 'experienceSearch' | 'account' | 'preferences')`.
- Toasts: `useToast().show(t('favourite.added'))`.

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

react-hook-form + zod (`@hookform/resolvers/zod`). Validation messages come from the catalogue through
`zodMessage(messages, 'error.key')` (read in the current language when the form validates), shown under the field
(`error` prop). Submit buttons use `loading` while the mutation runs. Errors from the API (`ApiError.message`)
are user-facing, in the current language, and shown in an `Alert tone="error"`.

## 7. Content rules (from the design decisions)

- French copy, taken from the mockup, and its English translation (§12). French is the reference language.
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
npm run i18n:check -- src/features/<feature>      # no French string left outside the catalogues (§12)
CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_SLOT=<n> node scripts/visual-compare.mjs <state ids>
```

The visual tool writes `e2e/.out/visual/<id>-<desktop|mobile>.png` (mockup left, app right) and a
`.diff.png`. Open the PNGs and compare region by region; iterate until they match. Add states for your
pages in `scripts/states/<feature>.mjs` (`export const STATES = [...]`, same shape as `scripts/visual-states.mjs`).
Mockup states are reached with `window.__dc` (see `design/README.md`).

## 10. SEO and analytics

- Every page renders `<Seo title description path … />` (`@/components/seo/Seo`) once: title and description
  from the catalogue (current language; crawlers get French, §12), canonical path (the same in every language, except the landing pages' `/en/` URLs, Decision 112), `noindex` on private pages (account, checkout, confirmations, auth),
  `jsonLd` where useful (vehicle `Product`/`Offer`, experience `TouristTrip`/`Product`, agency `AutoRental`,
  breadcrumbs). React 19 hoists the tags into `<head>`. `<Seo>` also removes the static head of `index.html` and of the
  prerendered pages (tags marked `data-static-head`, INVENTORY Decision 109): never add a second title, description or
  canonical elsewhere. A page whose head needs no server data can be listed in `src/prerender/heads.ts`, which
  `scripts/prerender.mjs` turns into `build/<path>.html` and `build/<path>/index.html` at build time, with the page
  itself rendered in `#root` (`src/entry-server.tsx`, Decision 113). `<Seo>` renders nothing at build time: the head
  of a prerendered page is the one `heads.ts` computes, so both must use the same functions. The vehicle and
  experience pages (Decision 118) are not in `heads.ts`: the build lists them from the API's catalogue
  (`scripts/catalogue.mjs`, shared with the sitemap) and writes, as their static head, exactly what their `<Seo>`
  reports while rendering with the build-time data (`SeoReport`); a page that renders no indexable head of its own
  URL (record gone, failed load) is not written. Never a live number (price, count) in a landing title or description:
  the build-time data can be days old (the vehicle page's description keeps its daily price, as before). JSON-LD built
  from live data (ItemList) goes in the page body with `<JsonLd>` (`@/components/seo/JsonLd`), so the prerendered
  HTML carries it with the values it shows.
- Prerendered pages are hydrated (`src/main.tsx`): their first render in the browser must equal the build's. In a
  component such a page renders (shell included), never read storage, `navigator`, `window`, `document`, the clock
  (`today()`, `Date.now()`, `new Date()`) or `Math.random()` while rendering; read them once `useHydrated()`
  (`@/lib/hooks/useHydrated`) is true, or in an effect (a portal into `document.body`, like `StickyActionBar`,
  renders once hydrated). Server data comes from query hooks: the build fetches the public ones the page's renders
  use (keys allowed in `BUILD_QUERIES`, `src/entry-server.tsx`, Decisions 115, 118: never a session, quote,
  availability, departures or dated search) and embeds them for the browser's first render; the others render their
  loading state. A date the page must show before then comes from `prerenderToday()` (`@/lib/clock`), as the vehicle
  search and the vehicle page's calendar do. A URL query the page reads at its first render is fine: `canHydrate`
  (`src/app/bootMode.ts`) renders such a visit on the client (campaign tags excepted). `e2e/hydration-flows.mjs`
  fails on any hydration error.
- Links: anything that opens another page is a `<Link>` (`<a href>`), never a `<button onClick={navigate}>`: Google only
  follows `<a href>` (Decision 108). Style it like the button it replaces (`text-decoration: none`, the button's font
  size). Buttons are for actions on the page.
- Landing pages: the registry `src/features/landing/cities.ts` (`LANDING_PAGES`: hub, cities, airports, city ×
  category; `EXPERIENCE_CITIES`) is the only list (routes, static heads, sitemap, home tiles, results canonical). A new
  city or page needs real inventory (no empty pages), its texts in both landing catalogues (`i18n/copy/{fr,en}/<city>.ts`,
  unique per page: never the same text with the name swapped; Decisions 110, 114) and an English slug (`en`): every
  landing page also exists at `/en/…`, shown in English without storing the language, with reciprocal `hreflang`
  (`<Seo alternates>`, static heads, sitemap; Decision 112). No other page gets an English URL or `hreflang`. Their
  FAQPage and BreadcrumbList come from `seo.ts` (static head and page share the same questions); the ItemList of the
  cars shown comes from the data the page shows (`liveJsonLd`). No Product/AggregateOffer on a page that lists cars
  (Google's product snippets are for one product). Landing pages render the same on the server and in the browser:
  no dates, storage or `window` in render, links to the results without dates (`cityResultsUrl`). The sitemap is
  written by the build from the static heads.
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

## 12. Translations (P12)

The interface exists in French (the reference) and English. Arabic is hidden. Decisions 93–97 of INVENTORY §5.

### Where catalogues live

- **Shared namespaces** (owned by the lead, read-only for features): `src/i18n/<name>/{fr,en,index}.ts`, reached
  through `ns`: `ns.common` (actions, states, universes, design system), `ns.shell` (header, bars, menus, footer,
  route titles), `ns.components` (cards, favourites, price lines, support links), `ns.payment` (card step),
  `ns.errors` (services' user-facing errors), `ns.labels` (labels the services build: specs, price lines, refund
  tiers), `ns.format` (days, «à»). Use them instead of repeating a word that is already there.
- **One catalogue pair per feature**, colocated: `src/features/<feature>/i18n/fr.ts`, `en.ts` and `index.ts`.
  Only that feature's engineer edits it, so parallel work never touches the same file. A string another feature
  also needs stays in your catalogue; list it in your report as a promotion candidate for `ns.common`.
- Long texts (terms, privacy, about, FAQ answers) are not messages: they are the per-locale content modules of
  `src/features/content/data/{fr,en}` (`useContent()`).

```ts
// src/features/account/i18n/fr.ts — the French text, copied verbatim from the code it replaces
export const fr = {
  title: 'Mes voyages',
  'cancel.confirm': 'Annuler la réservation {ref} ?',
  days: { one: '{count} jour', other: '{count} jours' },
  'terms.note': 'Lisez les <link>conditions</link>.',
} as const;

// en.ts — checked by the compiler against fr: same keys, same {placeholders}, same <tags>, same plural forms
import { translation } from '@/i18n';
import type { fr } from './fr';
export const en = translation<typeof fr>()({ title: 'My trips', /* … */ });

// index.ts
import { defineNamespace } from '@/i18n';
import { en } from './en';
import { fr } from './fr';
export const messages = defineNamespace('account', fr, en);
```

A missing key, an extra key or a placeholder that differs fails `tsc` (the error names the key).

### Keys and messages

- Flat, dotted, camelCase segments, grouped by screen or component: `'checkout.driver.title'`, `'error.email'`,
  `seoTitle`, `seoDescription`. One message per sentence: never build a sentence from translated pieces
  (`t('a') + name + t('b')`): put the whole sentence in one message with `{name}`. Word order differs.
- **Copy the French verbatim**, character for character: the no-break spaces (U+00A0 before `? : ! ;` and in
  «24 h/24», U+202F in amounts), the typographic apostrophe `’`, the guillemets. French pixels must not change
  (the visual states compare them). The same French sentence written twice with different spaces is two keys.
- English: British spelling (favourite, authorise, cancelled, kilometre), sentence case for titles and buttons,
  the typographic apostrophe `’`, «email» (not «e-mail»). Reuse the legacy wording
  (`CarRent-Front` `src/translations/en.json`) where the same string exists, and the glossary below.

### Using them

```tsx
import { ns, useT } from '@/i18n';
import { useFormat } from '@/app/state/preferences';
import { messages } from '../i18n';

const t = useT(messages);          // re-renders on a language change
const tc = useT(ns.common);
t('title');
t('cancel.confirm', { ref: trip.ref });             // {placeholders}: string or number, inserted as given
t('days', { count: n });                            // plural: `count` picks the form
t.rich('terms.note', { link: (chunks) => <Link to={paths.terms}>{chunks}</Link> });   // <tags> → nodes
t(`status.${trip.status}`);                         // computed keys are checked when the variable is a union
```

- **Plurals**: `{ one, other }` (optional `zero` for an exact 0, «Aucun avis» / «No reviews»), chosen with the
  language's rules: French 0 and 1 are singular («0 jour», «1 jour», «2 jours»), English only 1 («0 days», «1 day»).
  Never write `n > 1 ? 's' : ''`.
- **In JSX children, render a message that has `{placeholders}` with `t.rich`** (`{t.rich('count', { count: n })}`):
  each value stays its own text node, exactly like the `{n} villes` JSX it replaces, so French text does not move
  by a sub-pixel in the visual states. `t()` returns one string: use it for attributes, toasts, `<Seo>`, string props.
  More precisely, **reproduce the text-node split of the JSX you replace**: `t.rich` where the old code mixed text and
  values, `t()` where it was one string literal (add a tag such as `<noun>` only to keep an existing split). Don't run
  Prettier over converted TSX: it can insert `{' '}` and change the split.
- **Numbers inside a message are not formatted by `t`**: pass a formatted value (`f.number(4.8)`, `f.money(1196)`).
- **Headings with a serif accent**: either two keys (`lead`, `accent`) for components that take them, or one rich
  message `'Votre Maroc, <serif>clés en main.</serif>'` rendered with `t.rich(key, { serif: (c) => <span className="t-serif">{c}</span> })`.
- **Forms**: zod messages through `zodMessage(messages, 'error.key')` (or `{ ...zodMessage(…) }` in `refine`);
  in `superRefine`, `message: zodMessage(messages, 'error.key').error()`. They are read when the form validates.
- **Formatting**: `const f = useFormat()`: `f.money(mad)`, `f.charge(amount, currency)` (2 decimals EUR/USD),
  `f.dayShort`, `f.dayMonth`, `f.dayLong`, `f.date` («13 novembre 2026»), `f.monthYear`, `f.weekdayShort`,
  `f.weekdayDay`, `f.dayTime(iso, '10:00')` («ven. 13 nov. à 10:00»), `f.range(start, end)`, `f.days(n)`,
  `f.number(n, decimals)`, `f.fixed(n, decimals)`, `f.percent(n)`, `f.locale`. French is unchanged; English:
  «1,196 MAD», «€110», «$120», «Fri 13 Nov», «13 → 17 Nov», «4 days», «4.8», «10%». Never use `date-fns/locale`,
  `toLocaleString('fr-FR')` or `Intl` with a fixed locale in a component.
- **Non-React code** (services, `lib`): `translate(ns.errors, 'key', params)` (current language at the call);
  `const tx = liveT(messages)` for module-level helpers; `messageMap(ns.errors, { CODE: 'key' })` for a table of
  server codes (values read at each access); `getT(ns, locale)` for a fixed language; the `lib/format`
  functions take the language last and default to the current one. `PlainKeyOf<typeof messages>` types a table
  of keys whose messages take no parameter.
- **Language switch**: components that use `useT`, `useFormat` or `useLocale` re-render; the React Query cache is
  invalidated so the services re-map their labels. A text computed once and kept (a `useState` initialiser, a ref,
  a module constant) does not change: compute text at render.

### What is never translated

- Server-provided content: vehicle and experience names and descriptions, option and add-on titles, categories
  named by the server, agency rules, reviews, chat messages, blog posts, the server's own error text (shown as is
  in French only; in English our message replaces it, Decision 96).
- Proper names: Cardnd, WhatsApp, Stripe, Google, city names as the backend stores them («Fès», «Tanger»).
- Values sent to the server or kept in state and URLs: `ALL_CATEGORIES` ('Toutes'), the transmission filter
  ('Manuelle' | 'Automatique'), the country «Maroc», the contact form's subject and its «Téléphone:» line, the
  partner form's cities. Mark them `// i18n-ignore: <reason>` (same or previous line) or wrap a list in
  `// i18n-ignore-start` … `// i18n-ignore-end`. Never for display text.
- Language names in the picker (each in its own language: `LANGUAGE_NAMES`).
- Demo data (`services/mock`): it stays French in both languages.

### Testing both languages

- Unit tests run in French by default. For English: `setLocale('en')` (from `@/i18n`) and `setLocale('fr')` in
  `afterEach`; render inside `act()` when switching after mount. `src/i18n/i18n.test.ts` shows the patterns.
- Browser flows: `context.addInitScript(() => localStorage.setItem('cardnd.lang', '"en"'))`, or the header picker
  («Langue et devise» → «English»): see `e2e/i18n-flows.mjs`. Check the English layout on desktop and mobile
  (English is often shorter, but some labels are longer); the visual states (§9) stay French.
- `npm run i18n:check` (`scripts/i18n-check.mjs`) fails on French-looking string literals and JSX text outside the
  catalogues, the content modules, `services/mock` and tests. `npm run i18n:check -- src/features/<feature>`
  checks one feature strictly: bring it to 0. The default run still reports the phase-B features as pending; the
  lead removes a feature from `PENDING` in the script when merging it. The check is a heuristic (accents, French
  function words, the catalogues' French-only vocabulary): also read your files for short words it can miss
  («ou», «Note»), `aria-label`s and `title`s.

### Glossary

| French | English | | French | English |
|---|---|---|---|---|
| Cardnd | Cardnd | | caution | deposit |
| Mode Agence | Agency mode | | pré-autoriser, pré-autorisation | pre-authorise, pre-authorisation |
| Devenir partenaire | Join as a partner | | débiter / débit | charge |
| agence partenaire (vérifiée) | (verified) partner agency | | bon (QR), bon de réservation | (QR) voucher, booking voucher |
| prestataire | provider | | code PIN | PIN code |
| Véhicules · Voitures · Motos | Vehicles · Cars · Motorbikes | | prise en charge | pickup |
| Expériences | Experiences | | Récupération en agence | Pickup at the agency |
| location, louer | rental, rent | | retour, restitution | return |
| réservation | booking | | livraison | delivery |
| Mes réservations | My bookings | | Estimation | Estimate |
| Mes voyages · Voyages | My trips · Trips | | code promo | promo code |
| onglet « À payer » | “To pay” tab | | frais de service | service fee |
| Favoris | Favourites | | remise longue durée | long-stay discount |
| Profil | Profile | | Annulation gratuite | Free cancellation |
| Assistance | Support | | Remboursement intégral | Full refund |
| Se connecter, Connexion | Sign in | | kilométrage | mileage |
| Créer un compte, Inscription | Create an account, Sign up | | «/ jour», «dès» | «/ day», «from» |
| Se déconnecter | Sign out | | départ (expérience) | departure |
| Mot de passe oublié | Forgot password | | gratuité | free entry |
| Paiement sécurisé | Secure payment | | décharge | waiver |
| Langue et devise | Language and currency | | Adultes · Enfants · Bébés | Adults · Children · Infants |
| e-mail | email | | Dispo confirmée | Availability confirmed |
