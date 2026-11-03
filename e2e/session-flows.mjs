#!/usr/bin/env node
/**
 * Browser flows of the session (CK-02, AU-02/F-26, AU-01, STORAGE §2 and L3/L5/L6, API-FX-1), in Chromium, on a
 * Vite dev server with VITE_DATA_SOURCE=http and the LOCAL backend (scripts/local-backend), in French and English:
 *
 *   expired at «Pré-autoriser» — signed in on the checkout, the token expires (its `exp` is put in the past in
 *     storage, as if the page had stayed open), «Pré-autoriser» → the sign-in page with `?session=expired&redirect=`
 *     and the old site's notice; NO `POST /api/reservations` goes out (none without `Authorization`, none at all);
 *     L1–L3 removed, other keys kept; signing in brings the user back to the checkout, signed in, and the
 *     reservation is then posted with the token.
 *   401 on an authed read — the trips call answers 401 (refused token) → the sign-in page with
 *     `redirect=/user/reservationsHistory` → sign in → back to the trips.
 *   boot — the old site's keys: `client` and `draftReservation` removed, `selectedCurrency` carried over (prices
 *     in €), an already-expired session dropped silently (signed out on the same page, no redirect); the
 *     `cardnd.currency` choice with no live rate shows MAD (API-FX-1). Also in mock mode (no backend session).
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/session-flows.mjs
 *   SESSION_PORTS=5310,5311 LANGS=fr,en MODES=http,mock node e2e/session-flows.mjs
 *
 * Screenshots: e2e/.out/session/<mode>-<lang>-<flow>.png. Exit code 1 when a flow fails.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/session');
fs.mkdirSync(OUT, { recursive: true });
const API = (process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API)) throw new Error('session flows run against a local backend only');
const MODES = (process.env.MODES ?? 'http,mock').split(',');
const LANGS = (process.env.LANGS ?? 'fr,en').split(',');
const [HTTP_PORT, MOCK_PORT] = (process.env.SESSION_PORTS ?? '5310,5311').split(',').map(Number);
const CLIENT = { email: 'client@cardnd.test', password: 'Client12345' };

const day = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const qs = (over = {}) =>
  new URLSearchParams({
    city: 'Marrakech',
    type: 'car',
    startDate: day(210),
    returnDate: day(213),
    pickupTime: '10:00',
    returnTime: '10:00',
    ...over,
  }).toString();

/** Words of each language (the catalogues' text). */
const L = {
  fr: {
    expired: 'Votre session a expiré. Veuillez vous reconnecter.',
    emailOption: 'Se connecter avec e-mail et mot de passe',
    email: 'E-mail *',
    password: 'Mot de passe *',
    signIn: 'Se connecter',
    checkout: /Plus que quelques/,
    terms: /J'ai lu et j'accepte/,
    pay: 'Pré-autoriser',
    trips: /Mes\s*voyages/,
    menu: 'Menu du compte',
    signUp: 'Créer un compte',
  },
  en: {
    expired: 'Your session has expired. Please sign in again.',
    emailOption: 'Sign in with email and password',
    email: 'Email *',
    password: 'Password *',
    signIn: 'Sign in',
    checkout: /Just a few more/,
    terms: /I have read and accept/,
    pay: 'Pre-authorise',
    trips: /My\s*trips/,
    menu: 'Account menu',
    signUp: 'Create an account',
  },
};

/* ── Dev servers ────────────────────────────────────────────────────────── */
async function startServer(mode, port) {
  const env = { ...process.env, VITE_DATA_SOURCE: mode, VITE_MOCK_LATENCY: '60', VITE_API_PROXY: API };
  // Own process group, so stopping it also stops vite (not only the npx wrapper) and the port is free again.
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: ROOT, env, stdio: 'ignore', detached: true });
  child.stop = () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill();
    }
  };
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return { url, child };
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.stop();
  throw new Error(`vite (${mode}) did not start on ${port}`);
}

/* ── Harness ────────────────────────────────────────────────────────────── */
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];

async function flow(mode, lang, name, fn, { init } = {}) {
  if (!LANGS.includes(lang)) return;
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: lang === 'en' ? 'en-GB' : 'fr-FR' });
  if (lang === 'en') await context.addInitScript(() => localStorage.setItem('cardnd.lang', '"en"'));
  if (init) await context.addInitScript(init.fn, init.arg);
  const page = await context.newPage();
  const problems = [];
  // Every reservation POST the page sends, with its Authorization header; none is let through to the backend.
  const net = { posts: [] };
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Expected: the 401 the flows provoke, and the backend's refusals the stub answers.
    if (/status of (400|401|404)|js\.stripe\.com|net::/.test(t)) return;
    problems.push(`console: ${t}`);
  });
  if (mode === 'http') {
    await page.route('**/api/reservations', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      net.posts.push({ auth: route.request().headers().authorization ?? null });
      // Never book for real here: answer a refusal the checkout shows.
      return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'Test : réservation non créée.' }) });
    });
  }
  const label = `${mode} · ${lang} · ${name}`;
  const t0 = Date.now();
  try {
    await fn(page, net, L[lang]);
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ label, ok: true });
    console.log(`✓ ${label} (${Date.now() - t0} ms)`);
  } catch (e) {
    results.push({ label, ok: false });
    console.log(`✗ ${label}\n   ${String(e.message ?? e).split('\n').slice(0, 6).join('\n   ')}`);
  } finally {
    await page.screenshot({ path: path.join(OUT, `${mode}-${lang}-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`) }).catch(() => {});
    await context.close();
  }
}

const text = (page, t, timeout = 15_000) => page.getByText(t, { exact: false }).first().waitFor({ state: 'visible', timeout });
function assert(cond, message) {
  if (!cond) throw new Error(message);
}
const storage = (page, keys) =>
  page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, localStorage.getItem(k)])), keys);

/** The sign-in form (email step), from the page the app is on: `redirect` is kept by the options link. */
async function signInFromLogin(page, w) {
  await page.getByRole('button', { name: w.emailOption }).click();
  await page.waitForURL(/step=email/);
  assert(new URL(page.url()).searchParams.get('redirect'), 'the email step lost the redirect');
  await page.getByLabel(w.email, { exact: true }).fill(CLIENT.email);
  await page.getByLabel(w.password, { exact: true }).fill(CLIENT.password);
  await page.getByRole('button', { name: w.signIn, exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

async function signInPage(page, app, w) {
  await page.goto(`${app}/authentication/login?step=email`);
  await page.getByLabel(w.email, { exact: true }).fill(CLIENT.email);
  await page.getByLabel(w.password, { exact: true }).fill(CLIENT.password);
  await page.getByRole('button', { name: w.signIn, exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

/** The token of the page with `exp` put in the past (the signature no longer matters: it must never be sent). */
async function expireToken(page) {
  await page.evaluate(() => {
    const [h, p, s] = (localStorage.getItem('jwt_token') ?? '').split('.');
    const claims = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
    claims.exp = Math.floor(Date.now() / 1000) - 60;
    const body = btoa(JSON.stringify(claims)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    localStorage.setItem('jwt_token', `${h}.${body}.${s}`);
  });
}

async function expectExpiredLanding(page, w, redirect) {
  await page.waitForURL(/\/authentication\/login\?/, { timeout: 15_000 });
  const u = new URL(page.url());
  assert(u.searchParams.get('session') === 'expired', `no session=expired: ${u.search}`);
  assert(u.searchParams.get('redirect') === redirect, `redirect ${u.searchParams.get('redirect')} ≠ ${redirect}`);
  await text(page, w.expired);
  const s = await storage(page, ['jwt_token', 'auth_client', 'client', 'cardnd.lang', 'appBannerDismissed']);
  assert(s.jwt_token === null && s.auth_client === null && s.client === null, `session keys left: ${JSON.stringify(s)}`);
  assert(s.appBannerDismissed === '1761210000000', 'another key was removed');
  await expectSignedOut(page, w);
}

/** The interface shows a guest (the session query was reset): the account menu offers to sign up. */
async function expectSignedOut(page, w) {
  await page.getByRole('button', { name: w.menu }).click();
  await page.getByText(w.signUp, { exact: true }).first().waitFor({ timeout: 10_000 });
  await page.keyboard.press('Escape');
}

/* ── http mode ──────────────────────────────────────────────────────────── */
async function httpFlows(app, clio, lang) {
  await flow('http', lang, 'expired at Pré-autoriser → sign in → back to the checkout', async (page, net, w) => {
    await signInPage(page, app, w);
    const checkout = `/pages/booking-detail/${clio}?${qs()}`;
    await page.goto(`${app}${checkout}`);
    await page.getByRole('heading', { level: 1, name: w.checkout }).waitFor();
    await text(page, 'Client Test');
    await page.evaluate(() => {
      localStorage.setItem('client', '{"email":"old@example.test"}');
      localStorage.setItem('appBannerDismissed', '1761210000000');
    });
    await expireToken(page);
    const terms = page.getByRole('checkbox', { name: w.terms });
    await terms.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    if (!(await terms.isChecked())) await terms.check({ force: true });
    await page.locator('form button[type=submit]:visible', { hasText: w.pay }).first().click();
    await expectExpiredLanding(page, w, checkout);
    assert(net.posts.length === 0, `a reservation was posted after the expiry: ${JSON.stringify(net.posts)}`);
    assert(!net.posts.some((p) => !p.auth), 'a reservation went out without Authorization');

    await signInFromLogin(page, w);
    assert(new URL(page.url()).pathname + new URL(page.url()).search === checkout, `back on ${page.url()}`);
    await page.getByRole('heading', { level: 1, name: w.checkout }).waitFor();
    await text(page, 'Client Test');
    // Signed in again: the reservation now goes out with the token.
    const terms2 = page.getByRole('checkbox', { name: w.terms });
    await terms2.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    if (!(await terms2.isChecked())) await terms2.check({ force: true });
    await page.locator('form button[type=submit]:visible', { hasText: w.pay }).first().click();
    for (let i = 0; i < 50 && net.posts.length === 0; i++) await page.waitForTimeout(200);
    assert(net.posts.length === 1 && /^Bearer ey/.test(net.posts[0].auth ?? ''), `posts: ${JSON.stringify(net.posts)}`);
  });

  await flow('http', lang, '401 on the trips → sign in → back to the trips', async (page, net, w) => {
    await signInPage(page, app, w);
    await page.evaluate(() => localStorage.setItem('appBannerDismissed', '1761210000000'));
    // The server refuses the token on an authed read (revoked or expired server-side).
    await page.route('**/api/stats/client/reservations', (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Token expired' }) }),
    );
    await page.goto(`${app}/user/reservationsHistory`);
    await expectExpiredLanding(page, w, '/user/reservationsHistory');
    await page.unroute('**/api/stats/client/reservations');
    await signInFromLogin(page, w);
    assert(new URL(page.url()).pathname === '/user/reservationsHistory', `back on ${page.url()}`);
    await page.getByRole('heading', { level: 1, name: w.trips }).waitFor();
    assert(net.posts.length === 0, 'no reservation posted');
  });

  await flow(
    'http',
    lang,
    'an already-expired session at load is dropped silently',
    async (page, _net, w) => {
      await page.goto(`${app}/listings/listing-details/${clio}?${qs()}`);
      await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
      await page.waitForTimeout(1500);
      assert(new URL(page.url()).pathname.startsWith('/listings/listing-details/'), `moved to ${page.url()}`);
      const s = await storage(page, ['jwt_token', 'auth_client']);
      assert(s.jwt_token === null && s.auth_client === null, `expired session kept: ${JSON.stringify(s)}`);
      await expectSignedOut(page, w);
    },
    {
      init: {
        fn: () => {
          if (sessionStorage.getItem('__seeded')) return;
          sessionStorage.setItem('__seeded', '1');
          const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
          localStorage.setItem('jwt_token', `${b64({ alg: 'HS256' })}.${b64({ clientId: 'x', exp: 1700000000 })}.sig`);
          localStorage.setItem('auth_client', JSON.stringify({ clientId: 'x', clientname: 'Ancien' }));
        },
      },
    },
  );
}

/* ── Both modes: the old site's keys at boot ────────────────────────────── */
const LEGACY_KEYS = {
  fn: ([currency]) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('client', '{"email":"old@example.test"}');
    localStorage.setItem('draftReservation', '{"firstName":"Test","idPassportNumber":"X000"}');
    localStorage.setItem('selectedCurrency', currency);
    localStorage.setItem('appBannerDismissed', '1761210000000');
  },
  arg: ['EUR'],
};

async function bootFlows(mode, app, lang) {
  await flow(
    mode,
    lang,
    'boot: legacy keys removed, currency carried over',
    async (page) => {
      await page.goto(`${app}/`);
      await page.locator('main').waitFor();
      // Prices in € (the rate is live), e.g. the home rail.
      await page.getByText(/€/).first().waitFor({ timeout: 15_000 });
      const s = await storage(page, ['client', 'draftReservation', 'selectedCurrency', 'cardnd.currency', 'appBannerDismissed']);
      assert(s.client === null && s.draftReservation === null, `legacy keys left: ${JSON.stringify(s)}`);
      assert(s['cardnd.currency'] === '"EUR"', `currency not carried over: ${s['cardnd.currency']}`);
      assert(s.selectedCurrency === 'EUR' && s.appBannerDismissed === '1761210000000', 'other keys must stay');
      await page.reload();
      await page.getByText(/€/).first().waitFor({ timeout: 15_000 });
    },
    { init: LEGACY_KEYS },
  );
}

async function ratesDownFlow(app, clio, lang) {
  await flow(
    'http',
    lang,
    'no live EUR rate: prices in MAD, the choice kept',
    async (page) => {
      await page.route('**/api/currency/rates', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ base: 'MAD', rates: { EUR: null, USD: 0.1 } }) }),
      );
      await page.goto(`${app}/listings/listing-details/${clio}?${qs()}`);
      await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
      await page.locator('main').getByText(/MAD/).first().waitFor();
      const body = await page.locator('main').innerText();
      assert(!/€/.test(body), 'a price is shown in € without a live rate');
      assert((await storage(page, ['cardnd.currency']))['cardnd.currency'] === '"EUR"', 'the stored choice changed');
    },
    { init: { fn: () => localStorage.setItem('cardnd.currency', '"EUR"') } },
  );
}

/* ── Run ────────────────────────────────────────────────────────────────── */
const servers = [];
try {
  if (MODES.includes('http')) {
    const cars = await (await fetch(`${API}/api/client/available-cars?city=Marrakech&limit=200`)).json();
    const clio = cars.cars.find((c) => `${c.brand} ${c.subBrand}` === 'Renault Clio')?._id;
    if (!clio) throw new Error('Renault Clio not found on the local backend (run npm run seed:local)');
    const s = await startServer('http', HTTP_PORT);
    servers.push(s);
    for (const lang of ['fr', 'en']) {
      await httpFlows(s.url, clio, lang);
      await bootFlows('http', s.url, lang);
      await ratesDownFlow(s.url, clio, lang);
    }
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', MOCK_PORT);
    servers.push(s);
    for (const lang of ['fr', 'en']) await bootFlows('mock', s.url, lang);
  }
} finally {
  await browser.close();
  for (const s of servers) s.child.stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
