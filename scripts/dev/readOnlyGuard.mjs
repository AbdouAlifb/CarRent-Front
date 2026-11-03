/**
 * Read-only lock for the dev and preview servers (`npm run dev:prod-readonly`).
 *
 * When the Vite proxy targets a real backend (anything but localhost), the local app must be able to look
 * at real data without changing it: no booking, payment, message, review, profile edit, favourite, sign-up
 * or e-mail. This middleware sits in front of the proxy and answers 403 to every request that could write,
 * except the few that only sign in or compute a price.
 *
 * On by default for a non-local target; `VITE_API_READONLY=false` turns it off (deliberately), and
 * `VITE_API_READONLY=true` turns it on for a local backend too.
 */

/** Non-GET calls that change nothing on the server. */
const ALLOWED_WRITES = [
  { method: 'POST', path: /^\/api\/client\/auth\/login$/ }, // sign in (returns a token)
  { method: 'POST', path: /^\/api\/client\/auth\/google$/ }, // sign in with Google
  { method: 'POST', path: /^\/api\/reservations\/quote$/ }, // vehicle price quote (backend: «read-only quote endpoint»)
  { method: 'POST', path: /^\/api\/client\/activities\/[^/]+\/quote$/ }, // experience price quote (reads only)
];

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Paths the proxy forwards to the backend (see vite.config.ts). Socket.IO is listen-only in the app. */
const PROXIED = /^\/(api|uploads|static)(\/|$)/;

/** True when the request may go through while the lock is on. */
export function isAllowedWhileReadOnly(method, url) {
  const path = String(url ?? '').split('?')[0];
  if (!PROXIED.test(path)) return true; // the app's own files
  const m = String(method ?? 'GET').toUpperCase();
  if (READ_METHODS.has(m)) return true;
  return ALLOWED_WRITES.some((w) => w.method === m && w.path.test(path));
}

/** True for a proxy target on this machine. */
export function isLocalTarget(target) {
  try {
    const { hostname } = new URL(target);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
  } catch {
    return false;
  }
}

/** Whether the lock is on for this target and setting. */
export function readOnlyEnabled(target, setting) {
  if (setting === 'false') return false;
  if (setting === 'true') return true;
  return !isLocalTarget(target);
}

const MESSAGE =
  'Mode lecture seule : en local sur les données réelles, cette action est désactivée (aucune réservation, ' +
  'aucun paiement, aucun message n’est envoyé).';

/** Vite plugin: the lock on `vite` and `vite preview`, plus a startup notice. */
export function readOnlyGuard({ target, enabled }) {
  const middleware = (req, res, next) => {
    if (isAllowedWhileReadOnly(req.method, req.url)) return next();
    console.warn(`\x1b[33m[lecture seule]\x1b[0m bloqué : ${req.method} ${req.url?.split('?')[0]}`);
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ message: MESSAGE, code: 'READ_ONLY' }));
  };
  const notice = () =>
    console.log(
      `\n  \x1b[33mLecture seule\x1b[0m : API ${target}. Navigation et connexion OK ; réservations, paiements,\n` +
        '  messages, avis, favoris et modifications du profil sont bloqués par le serveur local.\n',
    );
  return {
    name: 'cardnd:read-only-api',
    configureServer(server) {
      if (!enabled) return;
      server.middlewares.use(middleware);
      server.httpServer?.once('listening', notice);
    },
    configurePreviewServer(server) {
      if (!enabled) return;
      server.middlewares.use(middleware);
      server.httpServer?.once('listening', notice);
    },
  };
}
