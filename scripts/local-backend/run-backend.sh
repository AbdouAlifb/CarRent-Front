#!/usr/bin/env bash
# Runs CarRent-back LOCALLY on :5055 with dotenv disabled and the environment of backend.env.sh.
#
#   BACKEND_DIR=~/code/CarRent-back bash scripts/local-backend/run-backend.sh
#
# Default BACKEND_DIR: a CarRent-back folder next to CarRent-Web.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="${BACKEND_DIR:-$HERE/../../../CarRent-back}"
BACKEND_DIR="$(cd "$BACKEND_DIR" 2>/dev/null && pwd)" || {
  echo "[backend] CarRent-back not found: set BACKEND_DIR" >&2
  exit 1
}
[ -f "$BACKEND_DIR/app.js" ] || { echo "[backend] $BACKEND_DIR/app.js missing" >&2; exit 1; }
[ -d "$BACKEND_DIR/node_modules" ] || { echo "[backend] run 'npm ci' in $BACKEND_DIR first" >&2; exit 1; }

# shellcheck source=backend.env.sh
source "$HERE/backend.env.sh"

case "$DB_URL" in
  mongodb://127.0.0.1*|mongodb://localhost*) ;;
  *) echo "[backend] refusing to start: DB_URL is not a localhost MongoDB" >&2; exit 1 ;;
esac

cd "$BACKEND_DIR"
exec node -r "$HERE/no-dotenv.cjs" app.js
