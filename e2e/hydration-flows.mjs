#!/usr/bin/env node
/**
 * Hydration of the prerendered pages (T-20261107-seo-plan, Decision 118): every page `scripts/prerender.mjs` wrote
 * with a body (`#root[data-prerendered]`), served as DigitalOcean App Platform serves `build/` (`/x` →
 * `x/index.html` or `x.html` without a redirect, any other path → the catch-all), with /api, /uploads, /static and
 * /socket.io proxied to the LOCAL backend. Every landing and content page, and a sample of the vehicle and
 * experience pages (`DETAIL_SAMPLE` of each, default 3), in these states:
 *
 *   fresh   — a first visit: hydrated (`window.__cardndBoot === 'hydrate'`), desktop and phone;
 *   en      — `cardnd.lang = "en"`: hydrated on the English pages; the French pages render on the client in English
 *             (the H1 is the English twin's, when the page has one);
 *   eur     — `cardnd.currency = "EUR"`: rendered on the client (the prerendered HTML is in MAD);
 *   signed  — signed in (the seeded client, through the sign-in page): hydrated (session and favourites after);
 *   search  — vehicle and experience pages: a stored vehicle search (Rabat, other dates): hydrated, then the stored
 *             search is the page's (`VehicleSearchProvider`);
 *   query   — vehicle and experience pages opened with a query the page reads (a results link's dates, an
 *             experience's party): rendered on the client (`canHydrate`).
 *
 * Each check fails on: a hydration error (`window.__hydrationErrors`, a console message about hydration or a
 * server/client mismatch), any console error or page error, the wrong boot mode, a visible H1 different from the
 * prerendered one (hydrated pages), more than one `<title>` or canonical once the page is running, or a link that
 * does not navigate inside the app (the page must be interactive: no full reload). A vehicle or experience page
 * also needs JSON-LD and its own share image in its file's static head, and its canonical once running.
 *
 *   # the home page too, and build-time data (Decision 115) from the local backend:
 *   VITE_DATA_SOURCE=http VITE_API_SAME_ORIGIN=true REACT_APP_BASE_URL=http://127.0.0.1:5055 PRERENDER_HOME=1 npm run build
 *   . /srv/projects/cardnd/.work/e2e/browser-env.sh
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/hydration-flows.mjs [--dist=build]
 *
 * Env: LOCAL_API_URL (http://127.0.0.1:5055), HYDRATION_PORT (5320), CATCHALL (app.html when the build has it, else
 * index.html), STATES (fresh,en,eur,signed,search,query), ONLY (regexp on «state page»), DETAIL_SAMPLE (3).
 * Screenshots of failures: e2e/.out/hydration/. Exit code 1 when a check fails.
 */
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/hydration');
fs.mkdirSync(OUT, { recursive: true });
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const DIST = path.resolve(ROOT, arg('dist') ?? 'build');
const API = new URL(process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055');
if (!/^(127\.0\.0\.1|localhost)$/.test(API.hostname))
  throw new Error('hydration flows run against a local backend only');
const PORT = Number(process.env.HYDRATION_PORT ?? 5320);
const APP = `http://127.0.0.1:${PORT}`;
const CATCHALL = process.env.CATCHALL ?? (fs.existsSync(path.join(DIST, 'app.html')) ? 'app.html' : 'index.html');
const STATES = (process.env.STATES ?? 'fresh,en,eur,signed,search,query').split(',');
const DETAIL_SAMPLE = Number(process.env.DETAIL_SAMPLE ?? 3);
/** Vehicle and experience pages (Decision 118), and the states only they are checked in. */
const DETAIL = /^\/(listings\/listing-details\/[^/]+|activities\/[^/]+\/[^/]+\/[^/]+)$/;
const DETAIL_STATES = new Set(['search', 'query']);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
const CLIENT = { email: 'client@cardnd.test', password: 'Client12345' };

/* ── The host: App Platform's static site, in front of the local backend ─────────────────────────────────── */

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};
const PROXIED = /^\/(api|uploads|static|socket\.io)(\/|$)/;
const isFile = (f) => f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile();

/** The file App Platform answers for a path: the file itself, `x/index.html`, `x.html`, else the catch-all. */
function fileFor(pathname) {
  const clean = decodeURIComponent(pathname).replace(/\/+$/, '');
  const base = path.join(DIST, clean);
  for (const f of [base, path.join(base, 'index.html'), `${base}.html`]) if (isFile(f)) return f;
  return path.join(DIST, CATCHALL);
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, APP);
  if (PROXIED.test(pathname)) {
    const up = http.request(
      {
        host: API.hostname,
        port: API.port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: API.host },
      },
      (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      },
    );
    up.on('error', () => res.writeHead(502).end());
    req.pipe(up);
    return;
  }
  const file = fileFor(pathname);
  res.writeHead(200, {
    'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
});
// The live chat's WebSocket: a raw pipe to the backend.
server.on('upgrade', (req, socket, head) => {
  const up = net.connect(Number(API.port), API.hostname, () => {
    up.write(
      `${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers)
        .map(([k, v]) => `${k}: ${k === 'host' ? API.host : v}`)
        .join('\r\n')}\r\n\r\n`,
    );
    if (head?.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});
await new Promise((ok) => server.listen(PORT, '127.0.0.1', ok));

/* ── The prerendered pages of the build ──────────────────────────────────────────────────────────────────── */

const decode = (s) =>
  s
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Every page file with a body: its path, language, prerendered H1, English twin (hreflang), build-time data. */
function prerenderedPages() {
  const pages = new Map();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.html')) {
        const html = fs.readFileSync(f, 'utf8');
        const marker = /<div id="root" data-prerendered="([^"]+)">/.exec(html);
        if (!marker || pages.has(marker[1])) continue;
        const root = html.slice(marker.index);
        pages.set(marker[1], {
          path: marker[1],
          lang: /<html lang="([a-z]+)"/.exec(html)?.[1] ?? 'fr',
          h1: decode(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(root)?.[1] ?? ''),
          en: /hreflang="en" href="https:\/\/cardnd\.com([^"]+)"/.exec(html)?.[1] ?? null,
          // Decision 115: the page was rendered with build-time data (cars, prices, live JSON-LD).
          data: html.includes('<script type="application/json" id="__CARDND_QUERY__">'),
          detail: DETAIL.test(marker[1]) ? (marker[1].startsWith('/listings/') ? 'vehicle' : 'experience') : null,
          // Decision 118: the head a crawler reads (JSON-LD, the record's share image).
          headLd: /<script data-static-head type="application\/ld\+json">/.test(html.slice(0, marker.index)),
          headImage: !/property="og:image" content="https:\/\/cardnd\.com\/og-cardnd\.jpg"/.test(html),
        });
      }
    }
  };
  walk(DIST);
  // Every landing and content page; vehicle and experience pages: a sample of each, spread over the list.
  const all = [...pages.values()].sort((a, b) => a.path.localeCompare(b.path));
  const sample = (kind) => {
    const list = all.filter((p) => p.detail === kind);
    const n = Math.min(DETAIL_SAMPLE, list.length);
    return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
  };
  const counts = {
    vehicle: all.filter((p) => p.detail === 'vehicle').length,
    experience: all.filter((p) => p.detail === 'experience').length,
  };
  return { pages: [...all.filter((p) => !p.detail), ...sample('vehicle'), ...sample('experience')], counts, all };
}

const { pages, counts, all } = prerenderedPages();
if (!pages.length) throw new Error(`no prerendered page in ${DIST}`);
const byPath = new Map(all.map((p) => [p.path, p]));
console.log(
  `${all.length} prerendered pages in ${DIST} (${all.filter((p) => p.data).length} with build-time data, ${counts.vehicle} vehicle and ${counts.experience} experience pages, ${DETAIL_SAMPLE} of each checked; catch-all ${CATCHALL}), states ${STATES.join(', ')}`,
);

/* ── Checks ──────────────────────────────────────────────────────────────────────────────────────────────── */

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};
const HYDRATION = /hydrat|did not match|server rendered|didn't match|recoverable/i;

/** The seeded client's session (storage of a sign-in through the app), for the `signed` state. */
async function signedInStorage() {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const page = await context.newPage();
  await page.goto(`${APP}/authentication/login?step=email`);
  await page.getByLabel('E-mail *', { exact: true }).fill(CLIENT.email);
  await page.getByLabel('Mot de passe *', { exact: true }).fill(CLIENT.password);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
  const state = await context.storageState();
  await context.close();
  assert(
    state.origins.some((o) => o.localStorage.some((i) => i.name === 'jwt_token')),
    'sign-in stored no token',
  );
  return state;
}

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n) => iso(new Date(Date.now() + n * 86_400_000));
/** A visitor's own search: another city and other dates than the build day's default. */
const STORED_SEARCH = {
  city: 'Rabat',
  kind: 'car',
  start: inDays(40),
  end: inDays(44),
  pickupTime: '11:00',
  returnTime: '11:00',
  delivery: false,
};

const STATE_SETUP = {
  fresh: { storage: {} },
  en: { storage: { 'cardnd.lang': '"en"' } },
  eur: { storage: { 'cardnd.currency': '"EUR"' } },
  signed: { storage: {}, signed: true },
  search: { storage: { 'cardnd.vehicleSearch': JSON.stringify(STORED_SEARCH) } },
  query: { storage: {} },
};

/** The query of a link that opens the page in a chosen state (`query`): a results link's dates, a party. */
const stateQuery = (page) =>
  page.detail === 'vehicle'
    ? `?city=Rabat&type=car&startDate=${inDays(30)}&returnDate=${inDays(33)}&pickupTime=10:00&returnTime=10:00`
    : '?adults=2';

/** The boot mode and H1 the page must show in a state. */
function expected(page, state) {
  if (state === 'eur' || state === 'query') return { boot: 'render', h1: page.h1 };
  if (state === 'en' && page.lang !== 'en') {
    const twin = page.en && page.en !== page.path ? byPath.get(page.en) : null;
    return { boot: 'render', h1: twin?.h1 ?? null };
  }
  return { boot: 'hydrate', h1: page.h1 };
}

const results = [];
let signedState = null;

async function check(state, page, { mobile = false } = {}) {
  const name = `${state}${mobile ? ' (phone)' : ''} ${page.path}`;
  if (ONLY && !ONLY.test(name)) return;
  if (DETAIL_STATES.has(state) && !page.detail) return;
  if (STATE_SETUP[state].signed && !signedState) signedState = await signedInStorage();
  const context = await browser.newContext({
    locale: 'fr-FR',
    ...(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: { width: 1360, height: 900 } }),
    ...(STATE_SETUP[state].signed ? { storageState: signedState } : {}),
  });
  await context.addInitScript((items) => {
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
  }, STATE_SETUP[state].storage);
  const tab = await context.newPage();
  const problems = [];
  tab.on('console', (m) => {
    if (m.type() === 'error' || HYDRATION.test(m.text()))
      problems.push(`console ${m.type()}: ${m.text().slice(0, 400)}`);
  });
  tab.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  const started = Date.now();
  try {
    const want = expected(page, state);
    await tab.goto(`${APP}${page.path}${state === 'query' ? stateQuery(page) : ''}`, { waitUntil: 'load' });
    await tab.waitForFunction(() => window.__cardndBoot, null, { timeout: 15_000 });
    await tab.waitForLoadState('networkidle').catch(() => {});
    await tab.waitForTimeout(500);
    const got = await tab.evaluate(() => ({
      boot: window.__cardndBoot,
      errors: window.__hydrationErrors ?? [],
      titles: document.querySelectorAll('title').length,
      canonicals: document.querySelectorAll('link[rel="canonical"]').length,
      staticHead: document.querySelectorAll('[data-static-head]').length,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
      // Live JSON-LD (`<JsonLd>`) once, never also in `<Seo>`'s or the static head's.
      itemLists: [...document.querySelectorAll('script[type="application/ld+json"]')].filter((s) =>
        /"@type":"ItemList"/.test(s.textContent ?? ''),
      ).length,
      search: localStorage.getItem('cardnd.vehicleSearch'),
    }));
    assert(!got.errors.length, `hydration errors: ${got.errors.join(' | ')}`);
    assert(got.boot === want.boot, `boot ${got.boot}, expected ${want.boot}`);
    assert(got.titles === 1 && got.canonicals <= 1, `${got.titles} titles, ${got.canonicals} canonicals`);
    assert(got.staticHead === 0, `${got.staticHead} static head tags left once running`);
    assert(got.itemLists <= 1, `${got.itemLists} ItemList JSON-LD scripts`);
    const h1 = decode(await tab.locator('main h1').first().innerText({ timeout: 10_000 }));
    if (want.h1 !== null) assert(h1 === want.h1, `H1 «${h1}», expected «${want.h1}»`);
    else assert(h1.length > 0, 'no H1');
    if (page.detail) {
      // Decision 118: what a crawler reads in the file, and the page's own head once it runs.
      assert(page.headLd, 'no JSON-LD in the static head');
      assert(page.headImage, 'the static head shares the site image, not the record’s');
      assert(got.canonical === `https://cardnd.com${page.path}`, `canonical ${got.canonical}`);
    }
    if (state === 'search') {
      const kept = JSON.parse(got.search ?? 'null');
      assert(kept?.start === STORED_SEARCH.start, `stored search replaced: ${got.search}`);
    }

    // Interactive: a link of the page navigates inside the app (no document load).
    await tab.evaluate(() => {
      window.__sameDocument = true;
    });
    const target = page.path === '/pages/faq' ? '/pages/aboutUs' : '/pages/faq';
    await tab.locator(`footer a[href="${target}"]`).first().click();
    await tab.waitForURL((u) => u.pathname === target, { timeout: 10_000 });
    await tab.locator('main h1').first().waitFor({ timeout: 10_000 });
    assert(await tab.evaluate(() => window.__sameDocument === true), 'the link reloaded the document');
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ name, ok: true });
    console.log(`✓ ${name} (${got.boot}, ${Date.now() - started} ms)`);
  } catch (e) {
    const message = [String(e.message ?? e), ...problems.filter((p) => !String(e.message).includes(p))].join('\n   ');
    results.push({ name, ok: false, error: message });
    console.log(`✗ ${name}\n   ${message.split('\n').join('\n   ')}`);
    await tab
      .screenshot({
        path: path.join(
          OUT,
          `${name
            .replace(/[^a-z0-9]+/gi, '-')
            .toLowerCase()
            .slice(0, 90)}.png`,
        ),
      })
      .catch(() => {});
  } finally {
    await context.close();
  }
}

try {
  for (const state of STATES) {
    if (!STATE_SETUP[state]) throw new Error(`unknown state ${state}`);
    for (const page of pages) await check(state, page);
    if (state === 'fresh') for (const page of pages) await check(state, page, { mobile: true });
  }
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} hydration checks passed`);
process.exit(failed.length ? 1 : 0);
