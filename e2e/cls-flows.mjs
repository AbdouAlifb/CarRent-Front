#!/usr/bin/env node
/**
 * Layout shift of the car landing pages (hub, city, airport, city × category; Decisions 114–116) and of a sample of
 * the vehicle and experience pages (Decision 118), measured as a phone on a slow network would see them: the build
 * served as App Platform serves it (gzip, `/x` → `x/index.html` or `x.html`, else the catch-all), /api, /uploads and
 * /static proxied to the LOCAL backend, 412 × 823 @2.625, 150 ms RTT, 1.6 Mbps down, 4× CPU (Lighthouse's mobile
 * conditions), browser cache off. A page fails when its CLS over the load plus 4 s (fonts swapping in, hydration,
 * live data refetched) is above 0.1.
 *
 *   VITE_DATA_SOURCE=http VITE_API_SAME_ORIGIN=true REACT_APP_BASE_URL=http://127.0.0.1:5055 npm run build
 *   . /srv/projects/cardnd/.work/e2e/browser-env.sh
 *   node e2e/cls-flows.mjs [--dist=build]
 *
 * Env: LOCAL_API_URL (http://127.0.0.1:5055), CLS_PORT (5330), MAX_CLS (0.1), ONLY (regexp on the path),
 * DETAIL_SAMPLE (vehicle and experience pages of each kind, 3). Exit code 1 when a page shifts more.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const DIST = path.resolve(ROOT, arg('dist') ?? 'build');
const API = new URL(process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055');
if (!/^(127\.0\.0\.1|localhost)$/.test(API.hostname)) throw new Error('CLS flows run against a local backend only');
const PORT = Number(process.env.CLS_PORT ?? 5330);
const MAX_CLS = Number(process.env.MAX_CLS ?? 0.1);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
const DETAIL_SAMPLE = Number(process.env.DETAIL_SAMPLE ?? 3);
const CATCHALL = fs.existsSync(path.join(DIST, 'app.html')) ? 'app.html' : 'index.html';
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
};
const isFile = (f) => f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile();
function fileFor(pathname) {
  const base = path.join(DIST, decodeURIComponent(pathname).replace(/\/+$/, ''));
  for (const f of [base, path.join(base, 'index.html'), `${base}.html`]) if (isFile(f)) return f;
  return path.join(DIST, CATCHALL);
}
const gzipped = new Map();
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://local');
  if (/^\/(api|uploads|static)(\/|$)/.test(pathname)) {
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
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
  if (/text|javascript|json|svg/.test(type)) {
    if (!gzipped.has(file)) gzipped.set(file, zlib.gzipSync(fs.readFileSync(file)));
    res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'cache-control': 'no-store' });
    res.end(gzipped.get(file));
  } else {
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  }
});
await new Promise((ok) => server.listen(PORT, '127.0.0.1', ok));

/** Every prerendered car landing page of the build (French and English), and a sample of the detail pages. */
function measuredPages() {
  const landing = new Set();
  const detail = { vehicle: [], experience: [] };
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.html')) {
        const marker = /<div id="root" data-prerendered="([^"]+)">/.exec(fs.readFileSync(f, 'utf8'));
        const p = marker?.[1];
        if (!p) continue;
        if (/^\/(location-voiture|en\/car-rental)(\/|-maroc|$)/.test(p)) landing.add(p);
        else if (/^\/listings\/listing-details\/[^/]+$/.test(p)) detail.vehicle.push(p);
        else if (/^\/activities\/[^/]+\/[^/]+\/[^/]+$/.test(p)) detail.experience.push(p);
      }
    }
  };
  walk(DIST);
  const sample = (list) => {
    const sorted = [...new Set(list)].sort();
    const n = Math.min(DETAIL_SAMPLE, sorted.length);
    return Array.from({ length: n }, (_, i) => sorted[Math.floor((i * sorted.length) / n)]);
  };
  return [...[...landing].sort(), ...sample(detail.vehicle), ...sample(detail.experience)].filter(
    (p) => !ONLY || ONLY.test(p),
  );
}

const pages = measuredPages();
if (!pages.length) throw new Error(`no landing page in ${DIST}`);
console.log(`${pages.length} pages in ${DIST}, CLS ≤ ${MAX_CLS}`);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];
try {
  for (const p of pages) {
    const context = await browser.newContext({
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 2.625,
      isMobile: true,
      hasTouch: true,
      locale: 'fr-FR',
    });
    await context.addInitScript(() => {
      // The promotional layers are fixed overlays; keep them out of the measure (they are not page layout).
      localStorage.setItem('marketing_modal_shown', 'true');
      localStorage.setItem('cardnd_payment_popup_count', '3');
      localStorage.setItem('appBannerDismissed', String(Date.now()));
      window.__cls = { value: 0, sources: [] };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue;
          window.__cls.value += e.value;
          for (const s of e.sources ?? [])
            window.__cls.sources.push(
              `${s.node?.nodeName ?? '?'}.${String(s.node?.className?.baseVal ?? s.node?.className ?? '').slice(0, 40)} y ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)} h ${Math.round(s.previousRect.height)}→${Math.round(s.currentRect.height)}`,
            );
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    try {
      await tab.goto(`http://127.0.0.1:${PORT}${p}`, { waitUntil: 'load', timeout: 60_000 });
      await tab.waitForTimeout(4000);
      const cls = await tab.evaluate(() => window.__cls);
      const ok = cls.value <= MAX_CLS;
      results.push({ p, ok });
      console.log(
        `${ok ? '✓' : '✗'} ${p} CLS ${cls.value.toFixed(3)}${ok ? '' : `\n   ${cls.sources.slice(0, 6).join('\n   ')}`}`,
      );
    } catch (e) {
      results.push({ p, ok: false });
      console.log(`✗ ${p} ${e.message}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} pages with CLS ≤ ${MAX_CLS}`);
process.exit(failed ? 1 : 0);
