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
| Build command      | `npm run build` (`tsc -b && vite build && node scripts/prerender.mjs --layout=both`) |
| Output directory   | `build`                                                                              |
| Catch-all document | `index.html` (single-page app)                                                       |
| Node               | 22 (`engines.node: 22.x`)                                                            |

Build-time variables (names only; values live in the app's settings): `VITE_DATA_SOURCE=http`,
`REACT_APP_BASE_URL` (`https://api.cardnd.com`), `REACT_APP_GOOGLE_CLIENT_ID` (must equal the backend's
`GOOGLE_CLIENT_ID`), `REACT_APP_META_PIXEL_ID`, `REACT_APP_ACTIVITIES_ENABLED`.

Never set `VITE_API_SAME_ORIGIN`, `VITE_FIXED_TODAY`, `VITE_MOCK_LATENCY`, `VITE_RESULTS_PAGE_SIZE` or
`NODE_ENV=production` (it skips devDependencies, so `tsc`/`vite` are missing). A variable change needs a rebuild.

## Deploy

1. Merge `master` into `production` and push.
2. DigitalOcean → Apps → `cardnd-storefront` → **Deploy** (owner). Prefer a quiet hour: tabs opened before a deploy
   may fail to load a page's code until reloaded.
3. In the build log: Node 22, `✓ built in …`, then `prerender: N pages (both)`.

## Verify

```bash
for h in cardnd.com www.cardnd.com; do curl -s https://$h/ | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js'; done   # new name on both
curl -sI https://cardnd.com/listings/listing-details/any-id | grep -iE '^HTTP|content-type'   # 200, text/html (catch-all)
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://cardnd.com/pages/faq        # 200, no redirect
curl -s https://cardnd.com/location-voiture/marrakech | grep -o '<link data-static-head rel="canonical"[^>]*>'
```

Then check the fixed behaviour on the live site. Live data is real: on bookings, stop at the card step unless the
owner says otherwise.

## Rollback

App Platform → `cardnd-storefront` → Deployments → redeploy the previous successful deployment, or revert the commit
on `production` and Deploy. The storefront is static: a rollback has no data impact.

## Retired

Azure (Static Web Apps, `SyncToAzure.yml`) was retired on 2026-10-22, and the Docker Hub image workflow and
`Digital-Ocean-Prod` / `staging` branches were removed on 2026-11-06 (kept as `archive/*` tags). Do not recreate them.
