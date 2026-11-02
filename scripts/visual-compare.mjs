#!/usr/bin/env node
/**
 * Visual comparison: the validated mockup vs the app, state by state, desktop and mobile.
 *
 *   npm run visual                 # all states
 *   npm run visual -- home results # only these ids
 *
 * It serves design/mockup and a production build of the app (with the mockup's clock and no
 * mock latency), captures each state in both, and writes e2e/.out/visual/<id>-<viewport>.png
 * (mockup left, app right) plus summary.json with a pixel-difference score per state.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { STATES } from './visual-states.mjs';
import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'e2e/.out/visual');
// VISUAL_SLOT=n lets several runs work in parallel (own ports and build folder).
const SLOT = Number(process.env.VISUAL_SLOT ?? 0);
const MOCK_PORT = 8765 + SLOT;
const APP_PORT = 4174 + SLOT;
const DIST = `e2e/.out/dist-${SLOT}`;
mkdirSync(OUT, { recursive: true });

// Extra states per feature: scripts/states/*.mjs export `STATES`.
const extraDir = join(ROOT, 'scripts/states');
const extra = existsSync(extraDir)
  ? (
      await Promise.all(
        readdirSync(extraDir)
          .filter((f) => f.endsWith('.mjs'))
          .map((f) => import(pathToFileURL(join(extraDir, f)).href)),
      )
    ).flatMap((m) => m.STATES ?? [])
  : [];
const ALL = [...STATES, ...extra];
const only = process.argv.slice(2);
const states = only.length ? ALL.filter((s) => only.includes(s.id)) : ALL;

/* ── Static server for the mockup ── */
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.css': 'text/css',
};
const mockServer = createServer((req, res) => {
  const p = join(
    ROOT,
    'design/mockup',
    decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/$/, '/index.html'),
  );
  if (!existsSync(p) || statSync(p).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(MOCK_PORT);

/* ── Build and preview the app ── */
// The comparison always runs on the demo data, whatever .env says.
const env = { ...process.env, VITE_FIXED_TODAY: '2026-10-23', VITE_MOCK_LATENCY: '0', VITE_DATA_SOURCE: 'mock' };
if (!process.env.SKIP_BUILD) {
  await new Promise((ok, ko) =>
    spawn('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, env, stdio: 'inherit' }).on(
      'exit',
      (c) => (c ? ko(new Error('build failed')) : ok()),
    ),
  );
}
const preview = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(APP_PORT), '--strictPort'], {
  cwd: ROOT,
  env,
  stdio: 'ignore',
  detached: true, // own process group, so the vite child under `npx` is stopped with it
});
await new Promise((r) => setTimeout(r, 2500));

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, full: true },
  { name: 'mobile', width: 390, height: 844, full: false },
];

// CHROMIUM_PATH lets a machine use an already installed Chromium instead of `npx playwright install`.
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const summary = [];
try {
  for (const state of states) {
    for (const vp of VIEWPORTS) {
      if (state.only && state.only !== vp.name) continue;
      const shots = [];
      for (const side of ['mockup', 'app']) {
        const ctx = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
          isMobile: vp.width < 500,
          hasTouch: vp.width < 500,
          reducedMotion: 'reduce',
        });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        if (side === 'mockup') {
          await page.goto(`http://localhost:${MOCK_PORT}/index.html`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(300);
          if (state.mockup) await page.evaluate(`(() => { const c = window.__dc; ${state.mockup}; })()`);
        } else {
          // The mockup has no home rating prompt (P5): mark it as shown for the demo client (mock user `u-1`).
          await page.addInitScript(() => {
            try {
              sessionStorage.setItem('rating_modal_shown_u-1', 'true');
            } catch {
              /* storage unavailable: the prompt may show */
            }
          });
          await page.goto(`http://localhost:${APP_PORT}${state.app}`, { waitUntil: 'networkidle' });
          if (state.appSetup) await state.appSetup(page, vp.name);
        }
        await page.waitForTimeout(900);
        const full = vp.full && state.full !== false;
        if (full) {
          // Scroll through the page once so lazy images load, then back to the top.
          await page.evaluate(async () => {
            for (let y = 0; y < document.body.scrollHeight; y += 700) {
              window.scrollTo(0, y);
              await new Promise((r) => setTimeout(r, 60));
            }
            window.scrollTo(0, 0);
          });
          await page.waitForTimeout(700);
        }
        const buf = await page.screenshot({ fullPage: full });
        shots.push(PNG.sync.read(buf));
        if (errors.length) console.warn(`[${state.id} ${vp.name} ${side}]`, errors.join(' | '));
        await ctx.close();
      }
      const [a, b] = shots;
      const w = Math.max(a.width, b.width);
      const h = Math.max(a.height, b.height);
      const gap = 24;
      const out = new PNG({ width: w * 2 + gap, height: h });
      out.data.fill(255);
      PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
      PNG.bitblt(b, out, 0, 0, b.width, b.height, w + gap, 0);
      writeFileSync(join(OUT, `${state.id}-${vp.name}.png`), PNG.sync.write(out));
      // Difference over the common area.
      const cw = Math.min(a.width, b.width);
      const ch = Math.min(a.height, b.height);
      const crop = (img) => {
        const c = new PNG({ width: cw, height: ch });
        PNG.bitblt(img, c, 0, 0, cw, ch, 0, 0);
        return c;
      };
      const diff = new PNG({ width: cw, height: ch });
      const n = pixelmatch(crop(a).data, crop(b).data, diff.data, cw, ch, { threshold: 0.15 });
      writeFileSync(join(OUT, `${state.id}-${vp.name}.diff.png`), PNG.sync.write(diff));
      const score = {
        id: state.id,
        viewport: vp.name,
        diffPct: +((n / (cw * ch)) * 100).toFixed(2),
        mockupHeight: a.height,
        appHeight: b.height,
      };
      summary.push(score);
      console.log(
        `${state.id.padEnd(28)} ${vp.name.padEnd(8)} diff ${String(score.diffPct).padStart(6)} %   height ${a.height} → ${b.height}`,
      );
    }
  }
} finally {
  writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
  await browser.close();
  try {
    process.kill(-preview.pid, 'SIGTERM');
  } catch {
    preview.kill();
  }
  mockServer.close();
}
