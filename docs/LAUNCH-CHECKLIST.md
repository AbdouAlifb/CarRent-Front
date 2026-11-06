# Launch checklist: CarRent-Web on cardnd.com

> **Historical document.** The storefront went live on 2026-11-03, switched in place: the redesign was merged into
> `CarRent-Front` `production` and the existing App Platform app (`cardnd-storefront`) was redeployed. The separate
> `CarRent-Web` repository, staging app and subdomain steps below were not used, and there is no staging
> environment. Current process: [DEPLOYMENT.md](../DEPLOYMENT.md). The legacy site is on branch `legacy-web-client`.

For the owner. Do the steps in order. Each step says what to set, where, and how to check it.

Nothing has been pushed or deployed yet. This file was written on 2026-11-01 from:

- this repository (`main` at `4f32da2`);
- the current storefront, `CarRent-Front`, branch `production` at `ff332dd` (read only);
- the backend, `CarRent-back` (read only; variable **names** only, no values were read).

When a fact cannot be read from the code, the step says so and tells you where to look.

> **Infrastructure facts (corrected 2026-11-03).** The workspace's own records are authoritative for hosting:
> `cardnd_full_app/cloud-docs/cardnd-production-handoff.md`, `cloud-docs/cardnd-azure-retirement-2026-10-22.md` and
> `CarRent-Front/DEPLOYMENT.md`. In short: **Azure was retired on 22 October 2026** (both resource groups deleted, the
> four Azure workflows `disabled_manually`); production is DigitalOcean only and **there is no staging environment**.
> The current storefront is App Platform static app `89d41fe2-6ad4-4032-9bb4-e6ec696ed1c6`, built from
> `CarRent-Front` branch `production`, **deploy-on-push disabled** (manual Deploy in the app UI), build variable
> `https://api.cardnd.com`, SPA catch-all `index.html`; DNS is at Porkbun (ALIAS `cardnd.com` and CNAME `www` → the
> storefront app). The API runs on the `cardnd-prod-01` Droplet, released by hand from `digitalocean-production`.
> Where a step below talks about Azure workflows or an Azure staging site, this note wins.

In the commands below:

- `API` is the API origin, the same value as the current site's `REACT_APP_BASE_URL`
  (the current site's code default is `https://api.cardnd.com`, `CarRent-Front/src/config.js:1`);
- `STAGING` is the staging origin you choose in step 3.1 (example: `https://staging.cardnd.com`).

```bash
API=https://api.cardnd.com          # check it against the current site's REACT_APP_BASE_URL
STAGING=https://staging.cardnd.com  # your choice, step 3.1
```

---

## Day-one blockers

Miss one of these and something breaks on launch day.

1. **Build variables.** Without `VITE_DATA_SOURCE=http` and `REACT_APP_BASE_URL`, the build is the **demo site**
   (sample cars, no real bookings): `src/services/index.ts:29-31`. Step 4.2.
2. **SPA catch-all.** Every unknown path must serve `index.html`, or every deep link, e-mail link and reload
   returns 404. Step 4.3.
3. **CORS.** The API answers only the origins listed in `CarRent-back/app.js`. The App Platform default URL
   (`*.ondigitalocean.app`) is not in the list. The live chat list lacks `https://www.cardnd.com`. Step 3.
4. **Google client id.** The current site has a hard-coded fallback id (`CarRent-Front/src/index.tsx:34-36`).
   The new app has none: without `REACT_APP_GOOGLE_CLIENT_ID`, «Continuer avec Google» is replaced by an
   «indisponible» message (INVENTORY Decision 64). The staging origin must also be added in Google Cloud. Steps 3.4 and 4.2.
5. **Legal text sign-off (P14 done, owner review open).** Terms, privacy, about and FAQ carry the legacy text
   verbatim, but several passages contradict the live product (NAPS and cash payment, cancellation annex,
   cars only…): INVENTORY Decisions 87–88 list them. Approve or correct them before launch. Step 12.
6. **Files other systems load from cardnd.com.** Done in P14: `public/assets/img/logo-smalln.png` (sign-up and
   password-reset e-mails) and `public/assets/cardnd-politiques-client-b2c.pdf` (old links) are served at their
   legacy paths. Check both URLs on staging. Step 6.3.
7. **Sitemap.** The committed `public/sitemap.xml` holds the static pages only. Regenerate it from production
   before the switch. Step 7.
8. **Keep `www` serving the site.** Sessions live in each origin's localStorage. If `www.cardnd.com` becomes
   a redirect, people signed in on `www` are signed out. Step 8.

---

## 0. Before you start

- [ ] **P14 is merged** (content port and contact form). Check on a local run or on staging:
  `/contact-us` sends a real message (your support inbox receives it); `/pages/terms-condition` and
  `/pages/privacy-policy` show the final text; the WhatsApp number and support e-mail appear on the contact page.
  P14 is merged; what remains is your sign-off of the legal text (INVENTORY Decisions 87–88).
- [ ] **English (P12, merged).** Check on staging: «Langue et devise» → English changes every page; a reload keeps English.
- [ ] **The e-mail logo is in the new site.** `CarRent-back/controllers/clientauthController.js:603` (the shared
  `sendEmail` template, used for the sign-up code and the password-reset code) loads
  `https://cardnd.com/assets/img/logo-smalln.png`. The current site serves it from `public/assets/img/`.
  The new `public/` folder has only `favicon.png`, `robots.txt` and `sitemap.xml`. The lead copies it before making
  the bundle; if it is not in your bundle, do it yourself right after step 1, then `git push`:

  ```bash
  mkdir -p public/assets/img
  cp <path-to>/CarRent-Front/public/assets/img/logo-smalln.png public/assets/img/
  git add public/assets/img/logo-smalln.png && git commit -m "Keep the e-mail logo at its old URL"
  ```

  Verify after the staging deploy: `curl -sI $STAGING/assets/img/logo-smalln.png` shows `content-type: image/png`
  (not `text/html`).
- [ ] **The terms PDF keeps its URL.** The current terms page links `/assets/cardnd-politiques-client-b2c.pdf`
  (`CarRent-Front/src/feature-module/pages/termscondition/termscondition.tsx:10`). P14 puts the PDF at that same path
  (`public/assets/cardnd-politiques-client-b2c.pdf`). Check it is in the bundle, and after the staging deploy:
  `curl -sI $STAGING/assets/cardnd-politiques-client-b2c.pdf` shows `content-type: application/pdf`.
- [ ] **The bundle is the final one.** The lead gives you a commit id. Check it:
  `git bundle list-heads CarRent-Web.bundle` must show that id for `refs/heads/main`.
- [ ] **The lead's checks pass** on that commit: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- [ ] **Collect the three values** the current site uses. They are not in this repository (`.gitignore` excludes
  every `.env*` file except `.env.example`). Where to find them:

  | Name | Where it is today |
  |---|---|
  | `REACT_APP_BASE_URL` | DigitalOcean → the current storefront app → Settings → its component → Environment variables. Also committed in `CarRent-Front/.env.production`. Code default `https://api.cardnd.com`. |
  | `REACT_APP_GOOGLE_CLIENT_ID` | Same places. It must equal the backend's `GOOGLE_CLIENT_ID`: the backend checks the Google token against it (`CarRent-back/controllers/authGoogle.js:6,18`). |
  | `REACT_APP_META_PIXEL_ID` | Same places (DigitalOcean variables, `CarRent-Front/.env.production`). |

- [ ] **Save the current app's spec.** It is in no repository. Either DigitalOcean → the current storefront app →
  Settings → App Spec, or:

  ```bash
  doctl apps list
  doctl apps spec get <current-app-id> > legacy-storefront-spec.yaml
  ```

  Write down its domains and their type (`cardnd.com`, `www.cardnd.com`?), its branch and whether it deploys on push.
  The legacy audit recorded «builds `production`, deploy-on-push disabled» (`docs/legacy-audit/STORAGE.md` §4.3):
  confirm it there.

---

## 1. Push the repository to a new GitHub repository

- [ ] On github.com, create a **new, empty, private** repository (no README, no .gitignore, no licence).
  Example name: `CarRent-Web`. Do **not** reuse `CarRent-Front`: it stays the legacy storefront (and the rollback
  path) as it is. Its old Azure workflow is disabled; never re-enable it.
- [ ] Clone the bundle and push:

  ```bash
  git clone CarRent-Web.bundle CarRent-Web
  cd CarRent-Web
  git log --oneline -1                      # the commit id the lead gave you
  git remote remove origin                  # origin points at the bundle file
  git remote add origin git@github.com:<your-account>/CarRent-Web.git
  git push -u origin main
  ```

  (With the GitHub CLI, after `git remote remove origin`:
  `gh repo create <your-account>/CarRent-Web --private --source=. --remote=origin --push`.)
- [ ] Verify: `git ls-remote origin main` prints the same id as `git rev-parse HEAD`.
  On github.com there is no `.env` file, no `dist/` and no `node_modules/`.

---

## 2. A real Stripe test-mode payment on your Mac

This is the only place to pay end to end with test cards. Staging uses the production API and its **live**
Stripe keys (step 6.3).

Prerequisites: Docker Desktop, Node 22, `CarRent-back` checked out next to `CarRent-Web` with `npm ci` done in it
(or set `BACKEND_DIR=/path/to/CarRent-back`). Full guide: [scripts/local-backend/README.md](../scripts/local-backend/README.md).

- [ ] In the Stripe Dashboard, in **test mode**: Developers → API keys. Copy the `sk_test_…` and `pk_test_…` keys
  of the same account. Never use `sk_live_…` here.
- [ ] Start the stack:

  ```bash
  cd CarRent-Web
  npm ci
  docker compose -f scripts/local-backend/docker-compose.yml up -d --wait

  # terminal 1: the backend on http://127.0.0.1:5055 (never reads CarRent-back's .env)
  export STRIPE_SECRET_KEY=sk_test_...
  export STRIPE_PUBLISHABLE_KEY=pk_test_...
  bash scripts/local-backend/run-backend.sh

  # terminal 2: demo data, then the app on the local API
  npm run seed:local
  VITE_DATA_SOURCE=http npm run dev          # http://localhost:5173
  ```

  `scripts/local-backend/backend.env.sh:18-19` keeps your exported keys (dummy keys otherwise).
- [ ] Sign in with `client@cardnd.test` / `Client12345`.
- [ ] **Vehicle, card `4242 4242 4242 4242`** (any future date, any CVC). Marrakech → a car → «Réserver» →
  confirm the times → checkout → apply `BIENVENUE10` → «Pré-autoriser» → the card step shows Stripe's form →
  pay → confirmation page.
  Verify: Stripe Dashboard (test mode) → Payments shows **one** payment of the amount shown in the card step,
  as an uncaptured hold (vehicles are held, then captured when an agency accepts:
  `CarRent-back/controllers/paymentController.js:187`). «Mes voyages» shows the trip.
- [ ] **3-D Secure, card `4000 0027 6000 3184`.** Complete the challenge → confirmation page.
- [ ] **Declined, card `4000 0000 0000 0002`.** A French error shows in the card step. Pay again with `4242…`:
  «Mes voyages» still shows **one** reservation for that booking.
- [ ] **Close and resume.** Close the card step (the leave guard asks «Quitter sans payer ?» when you navigate
  away). «Mes voyages» → «À payer» → «Reprendre» → pay with `4242…`.
- [ ] **Another currency.** Choose EUR in the preferences, book again: the card step and Stripe show EUR with
  2 decimals.
- [ ] **Experience.** `/activities` → an experience → date, start time, participants → checkout → «Payer» →
  `4242…` → success page («Confirmation en cours»: the card is held until the provider confirms).
- [ ] **Cancel.** On an upcoming trip, «Annuler»: the sheet shows the server's refund preview, then the outcome.
  Stripe Dashboard shows the payment's new status.
- [ ] Optional: the webhook backstop. `stripe listen --forward-to http://127.0.0.1:5055/api/payments/webhook`,
  then export the `whsec_…` it prints as `STRIPE_WEBHOOK_SECRET` before `run-backend.sh`. Without it, the
  browser's `POST /api/payments/finalize` does the work (`paymentController.js:8,161`).
- [ ] Stop: Ctrl-C the backend, then `docker compose -f scripts/local-backend/docker-compose.yml down`.

The same money path also runs automatically, without Stripe keys (fake Stripe.js): `node e2e/payment-flows.mjs`.

---

## 3. Backend and Google settings for the new origins

### 3.1 Choose the staging domain

The API's CORS lists are hard-coded in `CarRent-back/app.js` (not environment variables):

| List | Lines | Has `cardnd.com` | Has `www.cardnd.com` | Has `staging.cardnd.com` |
|---|---|---|---|---|
| HTTP API (`app.use(cors({ origin: [...] }))`) | 403-427 | yes (410) | yes (410) | yes (415) |
| Live chat (Socket.IO `cors.origin`) | 117-145 | yes (130) | **no** | yes (133) |

- [ ] Check whether `staging.cardnd.com` is free: `dig +short staging.cardnd.com` and the Porkbun DNS records. The old
  Azure staging site is retired (cloud-docs), so the name should be reusable; the handoff says staging records were
  preserved in Porkbun, so a stale record may still exist: replace it.
  - Free → use it. **No backend change is needed for staging.**
  - Taken → pick another name (for example `new.cardnd.com`) and add it to **both** lists (3.2).
- [ ] Do not test on the App Platform default URL (`<app>-<id>.ondigitalocean.app`): it is in neither list, so
  every API call fails there with a CORS error.

### 3.2 Backend CORS change

- [ ] In `CarRent-back/app.js`, add `https://www.cardnd.com` to the Socket.IO list (after line 130), so the chat
  works on `www` in every case. Add your staging origin to both lists if it is not `staging.cardnd.com`:

  ```js
  // app.js, Socket.IO cors.origin (lines 123-141)
        'https://cardnd.com',
        'https://www.cardnd.com',          // added: the storefront is also served on www
  // app.js, HTTP cors origin (lines 404-423), only if your staging origin is new
        'https://staging.cardnd.com',
        'https://new.cardnd.com',          // example: your staging origin
  ```

- [ ] Deploy the backend the way you do today: `cloud-docs/cardnd-production-handoff.md` § «GitHub and subsequent
  releases» (build the private artifact from `digitalocean-production`, verify it, `docker load` on the Droplet, update
  only the backend image in `/opt/cardnd/compose.apps.yaml`, back up first, recheck health). The Azure
  `deploy-acs.yml` workflow is disabled and its target no longer exists.
- [ ] Verify (each prints an `access-control-allow-origin` line with the origin you sent):

  ```bash
  curl -s -o /dev/null -D - -H "Origin: $STAGING" "$API/api/config/platform" | grep -i access-control-allow-origin
  curl -s -o /dev/null -D - -H "Origin: https://www.cardnd.com" "$API/socket.io/?EIO=4&transport=polling" | grep -i access-control-allow-origin
  curl -s -o /dev/null -D - -H "Origin: $STAGING" "$API/socket.io/?EIO=4&transport=polling" | grep -i access-control-allow-origin
  ```

### 3.3 What needs no backend change

- **Request headers.** The app sends `Authorization`, `Content-Type`, `Accept` and `X-Meta-Event-Id`,
  `X-Meta-FBP`, `X-Meta-FBC` (`src/services/http/createHttpApi.ts:673`). All are already allowed (`app.js:396-402`).
- **Stripe.** The publishable key comes from the backend (`GET /api/payments/config`, `STRIPE_PUBLISHABLE_KEY`).
  The return URL after a bank redirect is built in the browser from the page's own origin
  (`src/components/payment/PaymentSheet.tsx:250`, `CheckoutPage.tsx:218`, `ExperienceCheckoutPage.tsx:215`).
  The webhook is on the API origin (`POST /api/payments/webhook`), which does not change.
- **`WEBSITE_URL`** (contact and partner e-mails, the voucher PDF footer; default `https://cardnd.com`) stays as it is:
  the domain does not change.
- **`CLIENT_URL`** is the dashboard, not the storefront: it builds `/sessions/signin` and `/sessions/reset-password`
  links (`routes/clientauthRoutes.js:52`, `controllers/authController.js:177`).
- **E-mail links** hard-coded to `https://cardnd.com/...` (`/user/reservationsHistory`, `/user/user-messages`,
  `/user/reservations`, the home page) all exist in the new app; `/user/reservations` redirects to
  `/user/reservationsHistory` (INVENTORY Decision 26).

### 3.4 Google sign-in origins

The app uses Google Identity Services in popup mode (`src/services/googleIdentity.ts`, `ux_mode: 'popup'`): it needs
**Authorized JavaScript origins**, no redirect URI.

- [ ] Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs → the **web** client whose id is
  the backend's `GOOGLE_CLIENT_ID` (and `REACT_APP_GOOGLE_CLIENT_ID`).
- [ ] Authorized JavaScript origins: add `$STAGING`. Keep `https://cardnd.com` and `https://www.cardnd.com`.
  The current site's Google button (`@react-oauth/google`, `CarRent-Front/src/index.tsx:24`) works there today,
  so they should already be listed: check.
- [ ] Verify in step 6.1. Google says changes can take a few minutes to apply.

---

## 4. DigitalOcean App Platform: the staging app

Create a **new** app. Do not change the current storefront app: it is your rollback (step 10).

### 4.1 Create the app

- [ ] DigitalOcean → Apps → Create App → GitHub → authorise the new repository → branch `main` →
  autodeploy **off** (matches the current app, per the audit; you deploy by hand).
- [ ] The component type must be **Static Site** (not Web Service).
- [ ] Settings of the static site:

  | Setting | Value | Why |
  |---|---|---|
  | Build command | `npm run build` | `package.json`: `tsc -b && vite build` (type check, then build) |
  | Output directory | `dist` | `vite.config.ts` `build.outDir` (the current app uses `build/`) |
  | Catch-all document | `index.html` | single-page app: every path is a route in the browser |
  | Error document | leave empty | the app shows its own 404 page (INVENTORY Decision 26) |
  | Node version | from `package.json` `engines.node`: `>=20.19` | Vite 7 needs Node 20.19+ (the current app's Azure and Docker builds use Node 18) |

  Or paste this into Settings → App Spec (compare with what DigitalOcean generated; keep its region and route):

  ```yaml
  name: cardnd-web
  static_sites:
    - name: web
      github:
        repo: <your-account>/CarRent-Web
        branch: main
        deploy_on_push: false
      build_command: npm run build
      output_dir: dist
      catchall_document: index.html
      envs:
        - { key: VITE_DATA_SOURCE, value: "http", scope: BUILD_TIME }
        - { key: REACT_APP_BASE_URL, value: "<API origin>", scope: BUILD_TIME }
        - { key: REACT_APP_GOOGLE_CLIENT_ID, value: "<web OAuth client id>", scope: BUILD_TIME }
        - { key: REACT_APP_META_PIXEL_ID, value: "<pixel id>", scope: BUILD_TIME }
        - { key: REACT_APP_ACTIVITIES_ENABLED, value: "true", scope: BUILD_TIME }
  domains:
    - domain: staging.cardnd.com
      type: PRIMARY
  ```

  (`doctl apps create --spec cardnd-web.yaml` does the same from the terminal.)

### 4.2 Build-time variables

Vite reads them **at build time** and writes them into the JavaScript (`vite.config.ts`: `envPrefix: ['VITE_', 'REACT_APP_']`).
Changing one needs a new build and deploy.

| Name | Value | What happens if it is wrong |
|---|---|---|
| `VITE_DATA_SOURCE` | `http` | Unset and no `REACT_APP_BASE_URL` → the demo site with sample data (`src/services/index.ts:29-31`). |
| `REACT_APP_BASE_URL` | the API origin, as today. Origin only: no `/api`, no trailing slash needed (`src/services/index.ts:21`). | Empty with `VITE_DATA_SOURCE=http` → the app calls `/api` on its own origin, gets `index.html` back, and every screen shows an error. |
| `REACT_APP_GOOGLE_CLIENT_ID` | the web OAuth client id, equal to the backend's `GOOGLE_CLIENT_ID` | Empty → no Google button, an «indisponible» message instead. Different from the backend's → `INVALID_GOOGLE_TOKEN` (French error). |
| `REACT_APP_META_PIXEL_ID` | the current pixel id | Empty → no pixel. The pixel loads only on `cardnd.com` and `www.cardnd.com` (`src/services/analytics.ts:23`), never on staging. |
| `REACT_APP_ACTIVITIES_ENABLED` | `true` | Only the literal `false` hides experiences. The server's `activitiesEnabled` must also be on (INVENTORY Decision 36). |

Must **not** be set on DigitalOcean:

| Name | Why |
|---|---|
| `VITE_API_SAME_ORIGIN` | `true` makes the app call `/api` on its own origin (`src/services/index.ts:20`); a static site has no API there. |
| `VITE_FIXED_TODAY` | pins «today» to a fixed date (`src/lib/clock.ts:7`). For screenshots only. |
| `VITE_MOCK_LATENCY`, `VITE_RESULTS_PAGE_SIZE` | tests only. |
| `NODE_ENV=production` | npm then skips devDependencies; `tsc` and `vite` are devDependencies, so the build fails. If the log says `tsc: not found` or `vite: not found`, look for this variable. |

Names of the current app you can drop: `REACT_APP_ACTIVITY_CATEGORIES` (not read: INVENTORY Decision 29),
`SITE_URL`, `SITEMAP_API_BASE`, `USE_CLEAN_CITY_ROUTES`, `CARS_SITEMAP_ENDPOINT`, `ACTIVITIES_SITEMAP_ENDPOINT`
(the old post-build sitemap; the sitemap is now a separate script, step 7). `VITE_API_PROXY` is for the dev server
only and has no effect on a build.

Note: the build publishes source maps (`vite.config.ts` `build.sourcemap: true`), so the readable source can be
downloaded from the site. Keep or switch off: your choice (open decision, step 12).

### 4.3 Staging domain and first deploy

- [ ] App → Settings → Domains → add the staging domain. Create the DNS record DigitalOcean shows. Wait until the
  domain is active with its certificate.
- [ ] Deploy. Verify in the build log: the Node version is 20.19 or newer, and the last lines say `✓ built in …`.
  A warning about chunks larger than 500 kB is expected.
- [ ] Verify the static site:

  ```bash
  curl -sI "$STAGING/listings/listing-details/any-id" | grep -iE "^HTTP|content-type"   # 200, text/html (catch-all)
  curl -s "$STAGING/robots.txt" | head -1                                                  # "# Cardnd storefront…"
  curl -s "$STAGING/sitemap.xml" | head -2                                                 # XML, not HTML
  curl -s "$STAGING/" | grep -o '/assets/index-[A-Za-z0-9_-]*\.js'                         # the new app's entry file
  ```

- [ ] Open `$STAGING` with the browser's developer tools (Network + Console):
  the home page shows real vehicles; `api/config/platform` is requested from the API origin and answers 200;
  the console shows no CORS error.

Staging is crawlable (same `robots.txt`). Its canonical tags point to `https://cardnd.com` (`src/components/seo/Seo.tsx:12`),
so search engines treat cardnd.com as the original. Do not publish the staging link.

---

## 5. Security headers and Content Security Policy

Facts:

- The current site sends **no** security headers: `CarRent-Front/nginx.conf` and `staticwebapp.config.json` set none.
- INVENTORY §3.21 decided to apply a CSP at launch: the draft of `docs/legacy-audit/STORAGE.md` §5.1, minus
  Leaflet, Carto and Google Fonts (the new app self-hosts its fonts and has no map tiles).
- The repository does not show whether your App Platform static site can set response headers. Look in the static
  site component's settings. If there is no header setting, use a `<meta>` tag (below).

A wrong CSP breaks payment or sign-in. Test it on staging (step 6) before the switch. If it blocks something on launch
day, remove it and redeploy: the current site has none, so removing it loses nothing.

### 5.1 What the app loads (from the code)

| What | Origin | Directive | Where in the code |
|---|---|---|---|
| App code, styles, fonts, favicon | the site itself | `'self'` | `index.html`; fonts are files in `/assets/` |
| API calls, uploads, voucher PDFs | API origin | `connect-src` | `src/services/http/client.ts`, `src/services/index.ts` |
| Live chat (Socket.IO) | API origin, `wss://` and `https://` | `connect-src` | `src/services/realtime/chatSocket.ts:236-237` (WebSocket first, then polling) |
| Vehicle, experience and profile photos | API origin (`/uploads`, `/api/uploads`, `/static/experiences`) | `img-src` | `src/services/http/mappers/media.ts:20-27` |
| Photos stored as full `https://` URLs | as stored (used as is) | `img-src` | `media.ts:23`; Google profile photos (`*.googleusercontent.com`) are stored by `CarRent-back/controllers/authGoogle.js:42` |
| Placeholder image, photo preview | `data:`, `blob:` | `img-src` | `media.ts:10`; `EditProfileSheet.tsx:74` |
| Stripe.js and its card form | `https://js.stripe.com` | `script-src`, `frame-src` | `@stripe/stripe-js` (`pure` entry), `src/components/payment/stripeLoader.ts` |
| Stripe API, 3-D Secure | `https://api.stripe.com`, `https://hooks.stripe.com` | `connect-src`, `frame-src` | loaded by Stripe.js at runtime (audit draft §5.1) |
| Google sign-in | `https://accounts.google.com/gsi/client`, `/gsi/` frames, `/gsi/style` | `script-src`, `frame-src`, `connect-src`, `style-src` | `src/services/googleIdentity.ts:29` (+ audit draft §5.1) |
| Meta Pixel | `https://connect.facebook.net`, `https://www.facebook.com` | `script-src`, `connect-src`, `img-src` | `src/services/analytics.ts:70` (+ audit §5: beacons to `www.facebook.com/tr`) |

### 5.2 The policy

Replace `https://api.cardnd.com` if your API origin is different.

```
default-src 'self';
script-src 'self' https://js.stripe.com https://accounts.google.com/gsi/client https://connect.facebook.net;
style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style;
img-src 'self' data: blob: https://api.cardnd.com https://*.googleusercontent.com https://www.facebook.com;
font-src 'self';
connect-src 'self' https://api.cardnd.com wss://api.cardnd.com https://api.stripe.com https://accounts.google.com/gsi/ https://connect.facebook.net https://www.facebook.com;
frame-src https://js.stripe.com https://hooks.stripe.com https://accounts.google.com/gsi/;
object-src 'none';
base-uri 'self'
```

`'unsafe-inline'` in `style-src` follows the audit draft, which lists Stripe among its reasons.

- [ ] **With a header setting:** send it first as `Content-Security-Policy-Report-Only`, run step 6, then switch to
  `Content-Security-Policy`. Add `frame-ancestors 'self'` (header only).
- [ ] **Without a header setting:** the lead adds it as `<meta http-equiv="Content-Security-Policy" content="…">`, on one
  line, to the **production build only** (a `transformIndexHtml` plugin with `apply: 'build'` in `vite.config.ts`).
  In `index.html` itself it would break `npm run dev`: the dev server injects an inline script. A meta tag cannot be
  report-only and ignores `frame-ancestors`.
- [ ] Other headers, if you can set them: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `X-Frame-Options: SAMEORIGIN`.
- [ ] Do **not** send:
  - `Cross-Origin-Opener-Policy: same-origin`: Google sign-in opens a popup (`googleIdentity.ts`, `ux_mode: 'popup'`).
    `same-origin-allow-popups` is the strictest value that suits.
  - `Cross-Origin-Embedder-Policy: require-corp`: the API's `/uploads` images carry no `Cross-Origin-Resource-Policy`
    header (`CarRent-back/app.js:452`; only `/api/uploads` and `/static/experiences` have it, `app.js:430-445`).
  - A `Permissions-Policy` that blocks `geolocation` (the pickup's «Utiliser ma position»,
    `src/features/experiences/components/PickupPicker.tsx:48`) or `payment` (Stripe's card form).
- [ ] Verify on staging during step 6, Console open: no «Refused to load / connect / frame» message. If one appears,
  add exactly the origin it names. The pixel lines can only be checked on cardnd.com (step 9).

---

## 6. Checks on staging

Staging calls the production API: everything you do there is **real data**. Use your own client account.
On staging, **stop at the card step**: «Pré-autoriser» creates the reservation as `awaiting_payment`, and agencies
are contacted only after the card hold (`CarRent-back/controllers/reservationController.js:694-699`,
`paymentController.js:187`). A real card payment is a real booking sent to real agencies.

(There is no staging backend: the Azure one was deleted on 22 October 2026. The new front on a staging domain
therefore talks to the production API; a fully isolated test needs the local stack of `scripts/local-backend/`, or
`npm run dev:prod-readonly` for a read-only look at production data from your Mac.)

### 6.1 Google sign-in

- [ ] On `$STAGING/authentication/login`: Google's own button «Continuer avec Google» shows (not the «indisponible» message).
- [ ] Sign in with Google in the popup. The header shows your name. DevTools → Application → Local Storage → `$STAGING`
  has `jwt_token` and `auth_client`.
- [ ] Same from the sign-in sheet of a vehicle page («Réserver» as a guest).
- [ ] If the console says the origin is not allowed for the client id: step 3.4 is missing or not applied yet.

### 6.2 Live chat

- [ ] Signed in, open «Messages». DevTools → Network → WS: a `socket.io/?EIO=4&transport=websocket` connection, status 101.
- [ ] Write to support. From the dashboard (as a support agent), reply. The reply appears without a reload.
- [ ] Go to another page and have the agent reply again: a toast «Support Cardnd : …» shows and the unread badge counts it.

### 6.3 Smoke test

- [ ] **Search:** home → city and dates → results. If the city has more than 20 cars, «Voir plus de modèles» loads more.
  The Motos tab lists motorbikes.
- [ ] **Vehicle:** photos, price, agency rules. «Réserver» → time sheet → availability → (guest) sign-in sheet → checkout.
- [ ] **Reserve and pay (stop at the card step):** country and phone, licence, coupon field, «Pré-autoriser» → the card step
  shows Stripe's form. Close it. Leave the page: «Quitter sans payer ?». Then «Mes voyages» → «À payer»: the booking is
  there → «Retirer».
- [ ] **Trips:** «À venir», «Terminées», «À payer» show your real trips. «Télécharger le PDF» on a confirmed trip downloads the voucher.
- [ ] **Experiences:** `/activities` → an experience. The address bar shows `/activities/<city>/<slug>/<id>`. Choose a date,
  a start time and participants → checkout opens. Stop before «Payer» (an unpaid experience booking holds seats:
  INVENTORY Decision 81).
- [ ] **Account:** profile (edit and save your name), favourites (toggle a heart on a car and on an experience),
  «Mes avis», messages. An approved partner account sees «Mode Agence».
- [ ] **Password reset:** «Mot de passe oublié» → the e-mail code arrives → the reset page accepts it.
- [ ] **Old URLs** (each must land as written):

  | Open | Lands on |
  |---|---|
  | `/index` | `/` |
  | `/user/reservations` | `/user/reservationsHistory` |
  | `/listings/listing-grid?city=Marrakech&type=bikes` | results, Motos tab |
  | `/listings/listing-grid/suv-44?city=Marrakech&transmission=Automatic` | results, «SUV / 4×4» chip on |
  | `/listings/listing-grid/economy?city=Marrakech` | results, «Économique» chip on |
  | `/listings/listing-grid?city=Marrakech&pickup=<yyyy-mm-dd>&return=<yyyy-mm-dd>` | results with those dates |
  | `/authentication/login?redirectTo=%2Fjoin-us` | `/authentication/login?redirect=%2Fjoin-us` |
  | `/activities/details/<id>` | the experience at `/activities/<city>/<slug>/<id>` |
  | an `/activities/<city>/<slug>/<id>` URL from the current `sitemap.xml` | that experience |
  | `/does-not-exist` | the 404 page with a way back (the current site redirects home: Decision 26) |

  These are the cases of `e2e/account-flows.mjs` («old-urls») and `src/app/legacyUrls.test.ts`.
- [ ] **Reload test:** open a vehicle page, a results page and «Mes voyages» directly by URL and press reload: each loads (catch-all).
- [ ] **Mobile:** repeat search → vehicle → checkout on a phone.
- [ ] **Head tags:** DevTools → Elements → `<head>`: a French `<title>`, a description and `<link rel="canonical" href="https://cardnd.com/…">`.

### 6.4 A signed-in client stays signed in

The new app reads and writes the same two keys as the current site: `jwt_token` (raw) and `auth_client` (JSON)
(`src/services/http/session.ts:10-11`). localStorage belongs to one origin, so staging cannot see cardnd.com's session.
To simulate the switch:

- [ ] Sign in on `https://cardnd.com` (current site). DevTools → Application → Local Storage → `https://cardnd.com`:
  copy the values of `jwt_token` and `auth_client`.
- [ ] On `$STAGING`, add the same two keys with those values, then reload: you are signed in and «Mes voyages» lists your trips.
- [ ] These values are your session: do not paste them anywhere else. The real check is step 8.

---

## 7. Sitemap and robots.txt

The sitemap is generated **on purpose** from the public API, never during `npm run build`
(INVENTORY Decisions 19 and 74). The committed `public/sitemap.xml` holds 20 static URLs only (static pages, legacy category slugs, city landing pages).

- [ ] Generate it from production (read-only GET requests: `/api/config/platform`, `/api/client/cars`,
  `/api/client/bikes`, `/api/categories`, `/api/client/activities/sitemap`, `/api/blogs`):

  ```bash
  node scripts/generate-sitemap.mjs --api=$API
  # → "generate-sitemap: N URLs → …/public/sitemap.xml (vehicles V, experiences E, categories C)"
  git add public/sitemap.xml && git commit -m "Sitemap from production data" && git push
  ```

  Expect V > 0 and, with experiences on, E > 0. If the API cannot be read the script exits with code 1 and leaves
  the old file untouched.
- [ ] Deploy, then verify: `curl -s $STAGING/sitemap.xml | grep -c "<url>"` equals N.
- [ ] `robots.txt` needs no change. It disallows `/user/`, `/authentication/`, `/pages/booking-detail/`,
  `/pages/booking-success`, `/activities/checkout/`, `/activities/booking-success/` and points to
  `https://cardnd.com/sitemap.xml` (`public/robots.txt`).
- [ ] The sitemap is a snapshot. Run the script again when the fleet or the experiences change.
- [ ] **Static heads (INVENTORY Decision 109).** The build writes `<path>.html` for the city landing pages and the
  content pages. Check that the host serves them (if it does not, nothing breaks: the app sets the same head, but link
  previews and non-Google crawlers see the generic one):

  ```bash
  curl -s $STAGING/location-voiture/marrakech | grep -o '<link data-static-head rel="canonical"[^>]*>'
  # expected: href="https://cardnd.com/location-voiture/marrakech"
  curl -s $STAGING/en/experiences/marrakech | grep -o 'hreflang="[^"]*"\|<html lang="[a-z]*"'
  # expected: <html lang="en", hreflang="fr", hreflang="en", hreflang="x-default" (Decision 112)
  curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" $STAGING/pages/faq     # 200 and no redirect
  curl -s $STAGING/listings/listing-details/any-id | grep -c 'rel="canonical"'   # 0 (catch-all, generic head)
  ```

  If the first command prints nothing, App Platform does not map `/x` to `x.html`: tell the developer (the
  `--layout=dir` option writes `x/index.html` instead, once `/x` is known not to redirect to `/x/`).
  Measured on production 2026-11-03: App Platform does **not** map `/x` to `x.html`, so the build now writes both
  (`--layout=both`); check `/x` answers 200 without a redirect to `/x/` after each deploy.
- [ ] Open `https://www.opengraph.xyz/` (or paste a link in WhatsApp) for `/location-voiture/marrakech`: title,
  description and the mountain-road image appear.
- [ ] After the switch: Google Search Console (step 9) → Sitemaps → submit `https://cardnd.com/sitemap.xml`.

---

## 8. Cutover

- [ ] Steps 0 to 7 are done. The CSP (step 5), if any, passed on staging.
- [ ] If you will change DNS records yourself, lower their TTL a day before.
- [ ] Pick a quiet hour. Deploy the final commit to the new app.
- [ ] In a normal browser, sign in on `https://cardnd.com` (current site). Keep the tab open.
- [ ] Move the domains, keeping the **same names and types** as the current app (from step 0):
  - New app → Settings → Domains → add `cardnd.com` and `www.cardnd.com`.
  - If DigitalOcean refuses because the current app still holds a domain, remove it from the current app first, then
    add it to the new one.
  - Follow DigitalOcean's DNS instructions. Wait until both domains are active with a certificate.
  - Keep `www.cardnd.com` serving the site. Do not turn it into a redirect: clients signed in on `www` would be signed out.
- [ ] Verify both hosts serve the new app:

  ```bash
  curl -s https://cardnd.com/ | grep -o '/assets/index-[A-Za-z0-9_-]*\.js'      # new app (the old one has /static/js/main…)
  curl -s https://www.cardnd.com/ | grep -o '/assets/index-[A-Za-z0-9_-]*\.js'
  ```

- [ ] Reload the tab you signed in on: you are still signed in, «Mes voyages» lists your trips.
- [ ] Do step 9 now.

---

## 9. Right after the switch

- [ ] **Meta Pixel.** Meta Events Manager → your pixel → Test events → enter `https://cardnd.com` → open the site.
  Expect: `PageView` on every page change, `Search` on a vehicle search, `ViewContent` on a vehicle page,
  `InitiateCheckout` on «Pré-autoriser» (stop at the card step). `Purchase` fires only on a real paid booking and
  `Lead` only on a partner request: do not create them just for the test.
  DevTools → Application → Cookies: `_fbp` exists. Console: no CSP error for `facebook`.
  Event counts will differ from the current site (INVENTORY Decision 18).
- [ ] **Google sign-in** on `https://cardnd.com` and on `https://www.cardnd.com`.
- [ ] **Live chat** on both hosts (step 6.2).
- [ ] **Quick smoke:** home, search, a vehicle page, `/activities`, three old URLs from step 6.3, `/robots.txt`, `/sitemap.xml`.
- [ ] **E-mail logo:** request a password-reset code; the e-mail shows the Cardnd logo.
- [ ] **Google Search Console** (`docs/SEO-REVIEW.md` §5): add the Domain property `cardnd.com` (a TXT record at
  Porkbun), submit the sitemap, then URL Inspection → «Request indexing» for the seven landing pages
  (`/location-voiture/{marrakech,casablanca,rabat,tanger,fes,agadir}`, `/activites/marrakech`) and, at the end of the
  sitemap, their English versions (`/en/car-rental/…`, `/en/experiences/marrakech`). Note today's positions for
  the target searches as a baseline; check «Pages» (soft 404, duplicates) and «Core Web Vitals» weekly for 4–8 weeks.
  Bing Webmaster Tools: import from Search Console.
- [ ] **Watch for an hour or two:** the backend logs (CORS errors, 4xx/5xx spikes) and the Stripe Dashboard (live
  payments arrive as usual).

---

## 10. Rollback

When: payments fail, sign-in fails, or pages are broken and a fix is not minutes away.

- [ ] Move the domains back: new app → remove `cardnd.com` and `www.cardnd.com`; current app → add them back with the
  same types. The current app was not changed, so its last deployment serves again once the domains are active.
- What carries over in both directions:
  - **Sessions:** same keys (`jwt_token`, `auth_client`). The new app's own keys (`cardnd.lang`, `cardnd.currency`,
    `cardnd.vehicleSearch`) are ignored by the current site.
  - **Bookings, carts, messages, favourites:** they live in the backend.
- The backend CORS additions and the Google origins are additions: leave them.
- Keep the current app, its spec copy (step 0) and the `CarRent-Front` repository until you are sure. Do not delete them.

**Redeploying the current site.** The legacy app builds `CarRent-Front` branch `production` with deploy-on-push
disabled; its Azure workflow (`SyncToAzure.yml`) is `disabled_manually` and targets retired infrastructure: never
re-enable it.

- [ ] To redeploy the current app on DigitalOcean without a push: its page → Actions → Force rebuild and deploy, or
  `doctl apps create-deployment <current-app-id> --force-rebuild`.
- [ ] Never push CarRent-Web into `CarRent-Front`: that repository and its `production` branch are the rollback path,
  and the new app builds differently (Node 20.19+, output `dist/` instead of CRA's `build/`).
- (`CarRent-Front/.github/workflows/frontend-image.yml` also builds a Docker image on pushes to `Digital-Ocean-Prod`.
  The audit says that container path is not the production path today.)

---

## 11. Cache and CDN notes

- Every build gives new file names under `/assets/` (content hash in the name). `index.html` keeps its name.
  After each deploy, check that the live page names the new entry file (the `curl … index-*.js` lines above).
- The old Azure config cached `index.html` with `max-age=0, must-revalidate` and `/static/*` for a year
  (`CarRent-Front/staticwebapp.config.json`, now historical). If App Platform lets you set headers, use the same rule for the new app:
  `index.html` revalidated, `/assets/*` cached for a year. The repository does not show App Platform's own cache rules.
- A tab opened **before a deploy** may fail to load a page's code after it. The app then shows «Un problème est
  survenu … Rechargez la page» (`src/app/RouteError.tsx`). Deploy at a quiet hour.
- A tab of the **current site** open during the switch asks for `/static/js/…` files that the new site does not have.
  One reload fixes it.
- Neither app registers a service worker (none in `CarRent-Front/src` or `public`, none here), so a reload always gets
  whichever app the domain serves at that moment, after a switch and after a rollback.
- DNS is at Porkbun (ALIAS `cardnd.com`, CNAME `www`, TTL 600, per cloud-docs); no CDN in front is recorded there. If
  you add one later, purge it after a switch.

---

## 12. Owner decisions still open

Sign-offs:

- [ ] **Legal text** of the terms and privacy pages (P14 acceptance in [INVENTORY §4](INVENTORY.md#4-work-list-for-the-next-wave): «owner signs off the legal text»).
- [ ] **Support contacts:** phone and WhatsApp +212 708 282 195, e-mail contact@cardnd.com ([INVENTORY §5](INVENTORY.md#5-decisions-made), Decision 27: «Owner to confirm both at sign-off»).
- [ ] **ROADMAP decisions 1-10** ([ROADMAP §4](ROADMAP.md#4-decisions-for-the-owner)), in particular 3 (the «Agences vérifiées dans 20 villes» claim) and 7 (contact numbers).
- [ ] **Decisions 39–104** of [INVENTORY §5](INVENTORY.md#5-decisions-made) were made while you were away, on the stated defaults. Read them once.
- [ ] **Meta reports:** event counts change (Decision 18).

Follow-ups, not launch blockers:

- [ ] A Google Places key for radius and area pickups of experiences (Decision 79).
- [ ] Backend requests: accept `couponCode` in `/api/reservations/quote` (Decision 7); a client abandon endpoint for unpaid
  activity reservations, and `POST /api/payments/activity-reservations/:id/intent` refusing an authorised reservation
  (Decision 86); mount the blog routes (Decision 24; the footer links the blog, Decision 72); accept «activités» as a
  partner type (Decision 23).
- [ ] Backend security: `create-intent` has no authentication (INVENTORY §3.21, F-11, `back/routes/paymentRoutes.js:14`).
- [ ] Source maps published with the site (`vite.config.ts` `build.sourcemap: true`): keep or switch off.
- [ ] Which API staging uses (step 6): production, or a staging backend.
