# Deploying the storefront (cardnd.com)

Production: DigitalOcean App Platform static site `cardnd-storefront`, project **CARDND Production**, serving
`cardnd.com` and `www.cardnd.com` (DNS at Porkbun). It builds branch `production` of this repository. Deploys are
**manual**: pushing to `production` does not deploy. There is no staging environment.

## Branches

| Branch              | Role                                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `master`            | development line; feature branches start here and merge back by PR                                                                                                      |
| `production`        | what the App Platform app builds; receives `master` when a release is validated                                                                                         |
| `legacy-web-client` | the legacy CRA storefront as last deployed before the switch (`ff332dd`). Frozen: rollback reference only, never develop or deploy from it without the owner's decision |
| `archive/*` tags    | retired branches, kept so no code is lost                                                                                                                               |

```
feature branch ──PR──▶ master ──merge──▶ production ──manual Deploy──▶ cardnd-storefront
```

## Before merging to production

1. The owner has validated the change and given the go for this deploy.
2. The checks pass on the commit to release:

   ```bash
   npm ci
   npm run typecheck && npm run lint && npm test && npm run i18n:check && npm run build
   ```

   For UI changes, also run the browser flows of the area and `npm run visual -- <state ids>` (see `README.md`).

3. If vehicles, experiences or categories changed in a way search engines should see, regenerate the sitemap and
   commit it: `node scripts/generate-sitemap.mjs --api=https://api.cardnd.com` (read-only requests).
4. Note the live entry bundle (the rollback reference):
   `curl -s https://cardnd.com/ | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js'`.

## Build settings (App Platform)

| Setting            | Value                                                                                |
| ------------------ | ------------------------------------------------------------------------------------ |
| Build command      | `npm run build` (`tsc -b && vite build && vite build --ssr src/entry-server.tsx && node scripts/prerender.mjs --layout=both && node scripts/generate-sitemap.mjs --out=build/sitemap.xml`) |
| Output directory   | `build`                                                                              |
| Catch-all document | `index.html` (single-page app); `app.html` once the home page is prerendered (below) |
| Node               | 22 (`engines.node: 22.x`)                                                            |

Build-time variables (names only; values live in the app's settings): `VITE_DATA_SOURCE=http`,
`REACT_APP_BASE_URL` (`https://api.cardnd.com`), `REACT_APP_GOOGLE_CLIENT_ID` (must equal the backend's
`GOOGLE_CLIENT_ID`), `REACT_APP_META_PIXEL_ID`, `REACT_APP_ACTIVITIES_ENABLED`; `PRERENDER_HOME=1` only after the
catch-all switch below. The build reads the public API at `REACT_APP_BASE_URL` (GET only): the prerendered pages'
cars and prices (INVENTORY Decision 115) and the sitemap. When the API is slow or down the build still succeeds, with
those pages in their loading state (the browser then loads the data as before).

Never set `VITE_API_SAME_ORIGIN`, `VITE_FIXED_TODAY`, `VITE_MOCK_LATENCY`, `VITE_RESULTS_PAGE_SIZE` or
`NODE_ENV=production` (it skips devDependencies, so `tsc`/`vite` are missing). A variable change needs a rebuild.

### Prerendering the home page (one-time, owner)

The landing and content pages are prerendered with their body (INVENTORY Decision 113). The home page is not by
default: its file, `build/index.html`, is also the catch-all of every other URL, which must stay the empty app shell.
Every build also writes `build/app.html`, a byte copy of that shell. To prerender the home page:

1. App Platform → the static site's settings → **Catch-all document** `app.html` (app spec `catchall_document:
   app.html`), deploy. Nothing visible changes (same file under another name). Check:
   `curl -s https://cardnd.com/listings/listing-details/any-id | grep -c 'data-prerendered'` → `0`.
2. Add the build variable `PRERENDER_HOME=1`, deploy. Check: `curl -s https://cardnd.com/ | grep -o '<h1[^>]*>'`
   prints the home H1, and the catch-all check above still prints `0`.

Never set `PRERENDER_HOME=1` while the catch-all is `index.html`: every URL of the site would serve the home page's
HTML and canonical until the app starts.

## Deploy

1. Merge `master` into `production` and push.
2. DigitalOcean → Apps → `cardnd-storefront` → **Deploy** (owner). Prefer a quiet hour: tabs opened before a deploy
   may fail to load a page's code until reloaded.
3. In the build log: Node 22, `✓ built in …` (twice: the site, then the prerender's server build), then
   `prerender: N pages (both) …` and `prerender: build-time data on N/N pages` (fewer: the API did not answer for
   some pages; they still work, without cars in their HTML until the next deploy).
4. Purge Cloudflare's cache for HTML (owner): pages cached from the previous deploy name its JS and CSS files, which
   the new deploy removed. (A page that still loads an old file reloads itself once.)

## Verify

```bash
for h in cardnd.com www.cardnd.com; do curl -s https://$h/ | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js'; done   # new name on both
curl -sI https://cardnd.com/listings/listing-details/any-id | grep -iE '^HTTP|content-type'   # 200, text/html (catch-all)
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://cardnd.com/pages/faq        # 200, no redirect
curl -s https://cardnd.com/location-voiture/marrakech | grep -o '<link data-static-head rel="canonical"[^>]*>'
curl -s https://cardnd.com/location-voiture/marrakech | grep -o '<h1[^>]*>Location de voiture à'   # the body is prerendered
curl -s https://cardnd.com/location-voiture/marrakech | grep -c '__CARDND_QUERY__'               # 1: build-time data
for h in cardnd.com www.cardnd.com; do                                                          # app links (below)
  curl -sI https://$h/.well-known/apple-app-site-association | grep -iE '^HTTP|content-type'    # 200, no redirect, JSON
  curl -s https://$h/.well-known/assetlinks.json | grep -c REPLACE_WITH                         # 0 once the SHA-256 is in
done
```

Then check the fixed behaviour on the live site. Live data is real: on bookings, stop at the card step unless the
owner says otherwise.

## App links (`public/.well-known/`)

The mobile app (2.0.19+) opens cardnd.com / www.cardnd.com links: iOS Universal Links read
`/.well-known/apple-app-site-association`, Android App Links read `/.well-known/assetlinks.json`. Vite copies `public/`
(dot folders included) into `build/`, and App Platform serves a real file before the catch-all. Until they are
deployed both URLs return the catch-all `index.html`, and the app's links simply open the browser.

- **Paths**: the AASA `components` are the paths the app claims; they must stay identical to the mobile app's
  `lib/universalLinks.ts` `LINKED_PATHS` and `app.json` `android.intentFilters` (mobile repo). Checkout, payment
  return, booking confirmation and auth pages are not claimed on purpose: a 3-D Secure return must stay on the site.
  Adding a path here without the app knowing it opens the app on its home screen.
- **`assetlinks.json`**: `sha256_cert_fingerprints` holds a placeholder. The owner pastes the **App signing key**
  SHA-256 from Play Console → Cardnd → Test and release → App integrity → App signing (not the upload key; the upload
  key's may be added as a second entry for internal builds). Android verifies once at install: devices that installed
  2.0.19 before the real fingerprint was live re-verify only on update/reinstall (or `adb shell pm verify-app-links
  --re-verify com.openlluna.cardnd`).
- **Content type**: App Platform static sites cannot set response headers. `assetlinks.json` is served as JSON by its
  extension; the extensionless AASA gets the platform's default type. Apple's CDN fetches the file for the device and
  is known to accept it, but to be safe set a Cloudflare **Transform Rule → Modify response header** (owner):
  `http.request.uri.path eq "/.well-known/apple-app-site-association"` → set `Content-Type: application/json`.
  Purge `/.well-known/*` from Cloudflare's cache after changing either file. Apple's CDN refreshes its copy within
  about a day: check `https://app-site-association.cdn-apple.com/a/v1/cardnd.com`.

## Rollback

App Platform → `cardnd-storefront` → Deployments → redeploy the previous successful deployment, or revert the commit
on `production` and Deploy. The storefront is static: a rollback has no data impact.

## Retired

Azure (Static Web Apps, `SyncToAzure.yml`) was retired on 2026-10-22, and the Docker Hub image workflow and
`Digital-Ocean-Prod` / `staging` branches were removed on 2026-11-06 (kept as `archive/*` tags). Do not recreate them.
