/**
 * Preload for the LOCAL backend: `node -r <this file> app.js`.
 * It makes `require('dotenv').config()` a no-op inside CarRent-back, so neither `.env` nor
 * `.env.local` (which hold PRODUCTION credentials) is ever read. The process only sees the
 * environment exported by run-backend.sh (backend.env.sh). No backend file is modified.
 */
const Module = require('module');
const originalLoad = Module._load;
const NOOP = () => ({ parsed: {} });

Module._load = function patchedLoad(request, parent, isMain) {
  // `dotenv/config` loads the file as a side effect of require: never load it at all.
  if (request === 'dotenv/config') return {};
  const loaded = originalLoad.apply(this, arguments);
  if (request === 'dotenv') return Object.assign({}, loaded, { config: NOOP, configDotenv: NOOP });
  return loaded;
};
process.stderr.write('[rv-local] dotenv disabled: CarRent-back/.env and .env.local are NOT loaded\n');
