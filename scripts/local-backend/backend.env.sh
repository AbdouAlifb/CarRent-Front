# Environment of the LOCAL CarRent-back (sourced by run-backend.sh).
# Every value is local or a dummy: no production credential lives here, and the backend's own
# .env / .env.local are never read (no-dotenv.cjs). Override any value by exporting it before.
export NODE_ENV="${NODE_ENV:-development}"
export PORT="${PORT:-5055}"
export DB_URL="${DB_URL:-mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true}"
export MONGODB_URI="$DB_URL" MONGO_URI="$DB_URL"
export REDIS_HOST=127.0.0.1 REDIS_PORT=6379 REDIS_TLS=false
export JWT_SECRET="local-dev-jwt-secret"
export CLIENT_URL=http://localhost:5173 WEBSITE_URL=http://localhost:5173 DASHBOARD_URL=http://localhost:5174
# No ticketing service locally: calls fail fast and the backend logs them.
export TICKETING_SERVICE_URL=http://127.0.0.1:5999
export ACTIVITIES_PUBLIC_ENABLED=true
export DISABLE_DEV_SCHEDULERS=true
# Dummy Stripe keys: creating a payment fails (the API answers 502 «Échec de l'initialisation du
# paiement en ligne»), which the app shows as «paiement indisponible». Put a Stripe TEST key here
# (sk_test_…) to get a real client secret.
export STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-sk_test_local_disabled}"
export STRIPE_PUBLISHABLE_KEY="${STRIPE_PUBLISHABLE_KEY:-pk_test_local_disabled}"
export RESEND_API_KEY=re_local_disabled
export VOUCHER_SECRET=local-voucher-secret
export SUPER_ADMIN_EMAIL=admin@cardnd.test SUPER_ADMIN_PASSWORD=LocalAdmin123
