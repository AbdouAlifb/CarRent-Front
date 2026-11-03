# Local backend (MongoDB + Redis + CarRent-back + seed)

Everything here runs **on your machine only**. Nothing targets `api.cardnd.com`:

- `run-backend.sh` starts CarRent-back with `no-dotenv.cjs` preloaded, so the backend's `.env` /
  `.env.local` (production credentials) are **never read**; it only sees `backend.env.sh` (all local or dummy values)
  and refuses a `DB_URL` that is not localhost.
- `seed.cjs` refuses any `DB_URL` or `LOCAL_API_URL` whose host is not localhost.
- The app, in http mode, calls `/api` on its own origin; Vite proxies that to `VITE_API_PROXY`
  (default `http://127.0.0.1:5055`).

## Run the whole stack on the Mac

Prerequisites: Docker Desktop, Node 22, `CarRent-back` checked out next to `CarRent-Web`
(otherwise set `BACKEND_DIR=/path/to/CarRent-back` in steps 2 and 3).

```bash
# 1. MongoDB (replica set rs0) + Redis, on 127.0.0.1
cd CarRent-Web
docker compose -f scripts/local-backend/docker-compose.yml up -d --wait

# 2. Backend on http://127.0.0.1:5055 (terminal 1; `npm ci` once in CarRent-back first)
bash scripts/local-backend/run-backend.sh

# 3. Demo data (terminal 2, backend running). Safe to run again at any time.
npm run seed:local

# 4. The app on the real local API
VITE_DATA_SOURCE=http npm run dev          # http://localhost:5173
```

Sign in with **client@cardnd.test / Client12345**.

Stop: `Ctrl-C` the backend, `docker compose -f scripts/local-backend/docker-compose.yml down`
(add `-v` to wipe the database).

## What the seed creates

Idempotent (natural keys and fixed ids): run it twice, get the same database.

| Area | Data |
|---|---|
| Platform | long stay 10 % (7 days) / 20 % (28 days), online payment `full`, min 1 day, commission 15 %, EUR / USD rates |
| Agencies (Marrakech, verified, online payment on) | **Atlas Cars Marrakech** (delivery 150 MAD, 4.8 ★), **Majorelle Rent** (free city delivery), **Activity Agency Marrakech** (experiences) |
| Agency rules | 200 km/day then 2 MAD/km, minimum age, deposit, fuel policy |
| Cars | the 14 cars of `src/services/mock/fixtures.ts` (same models, prices, categories) |
| Motorbikes | Yamaha TMAX 560, Honda X-ADV, … with day-1 / day-2+ price tiers |
| Experiences | the backend's own experience bootstrap: 8 activities with packs, options and their open slots for the coming months |
| Blog | 2 posts (stored only: the blog routes are not mounted in CarRent-back) |
| Coupons | `BIENVENUE10` (−10 %), `EPUISE5` (usage limit reached) |
| Client | `client@cardnd.test` / `Client12345`, registered through the API, phone +212 6 12 34 56 78 |
| Reservations | one upcoming confirmed trip (Tucson, voucher CDN-47391, PIN 481736), one completed trip (Duster, to rate), one cart to pay; agency conversation for the upcoming trip; favourites and the Duster rating reset |

Payments: `backend.env.sh` uses a dummy Stripe key, so creating a booking stores the reservation
and then answers 502; the app shows «paiement indisponible» (and never creates a second
reservation on retry). For a real Stripe **test-mode** run, export `STRIPE_SECRET_KEY=sk_test_…` and
`STRIPE_PUBLISHABLE_KEY=pk_test_…` (same Stripe account) before `run-backend.sh`: the checkout's card
step then mounts Stripe's PaymentElement (cards `4242 4242 4242 4242`, 3-D Secure `4000 0027 6000 3184`,
declined `4000 0000 0000 0002`). Without network to Stripe, `node e2e/payment-flows.mjs` drives the
same flows with a fake Stripe.js.

## Tests against the local API

```bash
LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api     # every Api method of src/services/http
```

Browser flows (app running with `VITE_DATA_SOURCE=http npm run dev`):

```bash
APP_URL=http://localhost:5173 node scripts/local-backend/flows.mjs   # screenshots in e2e/.out/flows/
node e2e/payment-flows.mjs   # money path, http + mock (starts its own Vite servers, fakes Stripe.js)
# CHROMIUM_PATH=/path/to/chrome when Playwright's own Chromium is not installed
```

Pricing parity (the front-end guest estimate vs the backend's `resolveReservationPricing`) runs in
`npm test` whenever a CarRent-back folder is found (`BACKEND_DIR`, `../CarRent-back`); print the
table with `PRICING_PARITY_TABLE=1 npx vitest run src/lib/pricing/pricing.parity.test.ts`.

## Environment

| Variable | Default | Used by |
|---|---|---|
| `BACKEND_DIR` | `../CarRent-back` | run-backend.sh, seed.cjs, parity and account tests |
| `DB_URL` | `mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true` | run-backend.sh, seed.cjs |
| `LOCAL_API_URL` | `http://127.0.0.1:5055` | seed.cjs, `npm run test:api` (tests are skipped when unset) |
| `VITE_DATA_SOURCE` | `http` if `REACT_APP_BASE_URL` is set, else `mock` | the app |
| `VITE_API_PROXY` | `http://127.0.0.1:5055` | Vite dev / preview proxy for `/api`, `/uploads`, `/static`, `/socket.io` |
