#!/usr/bin/env node
/**
 * Browser flows of the account side (P5 trip actions, P13 account, P15 results paging and old URLs), in Chromium:
 *
 *   http mode — a Vite dev server with VITE_DATA_SOURCE=http on the LOCAL backend, signed in as a dedicated
 *     fixture client (e2e/account-fixtures.cjs: its own bookings, the shared demo account is not touched):
 *     home rating prompt, cancel with the server preview, cancel within 48 h (questions), extension request,
 *     voucher PDF, rating a past trip, carts («Reprendre» link, «Retirer», «Dates passées»), profile edit with
 *     photo, «Mes avis» list and delete, «Mode Agence», results paging, old URLs, head tags.
 *   mock mode — the same pages on the demo data.
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/account-flows.mjs     # both modes
 *   MODES=mock node e2e/account-flows.mjs                                    # one mode
 *
 * Screenshots: e2e/.out/account/<mode>-<flow>.png. Exit code 1 when a flow fails.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/account');
fs.mkdirSync(OUT, { recursive: true });
const API = (process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API)) throw new Error('account flows run against a local backend only');
const MODES = (process.env.MODES ?? 'http,mock').split(',');
const EMAIL = 'p5.flows@cardnd.test';
const PAGE_SIZE = 5;

const day = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
/** The calendar's accessible day name, «mercredi 30 décembre». */
const dayLabel = (iso) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00`));
const results = (over = {}) =>
  `/listings/listing-grid?${new URLSearchParams({
    city: 'Marrakech',
    type: 'car',
    startDate: day(30),
    returnDate: day(33),
    pickupTime: '10:00',
    returnTime: '10:00',
    ...over,
  })}`;

const fixtures = (...args) =>
  JSON.parse(
    execFileSync('node', ['e2e/account-fixtures.cjs', EMAIL, ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, LOCAL_API_URL: API },
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .at(-1),
  );

/* ── Dev servers ────────────────────────────────────────────────────────── */
/** A port nobody listens on (other engineers' dev servers may hold the usual ones). */
async function freePort(from) {
  for (let port = from; port < from + 50; port++) {
    const ok = await new Promise((resolve) => {
      const srv = net.createServer();
      srv.once('error', () => resolve(false));
      srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(true)));
    });
    if (ok) {
      // Also nothing answering on localhost (IPv6).
      const busy = await fetch(`http://localhost:${port}`).then(() => true, () => false);
      if (!busy) return port;
    }
  }
  throw new Error('no free port');
}

async function startServer(mode, preferred) {
  const port = await freePort(preferred);
  const env = {
    ...process.env,
    VITE_DATA_SOURCE: mode,
    VITE_MOCK_LATENCY: '60',
    VITE_API_PROXY: API,
    VITE_RESULTS_PAGE_SIZE: String(mode === 'mock' ? 6 : PAGE_SIZE),
  };
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: ROOT, env, stdio: 'ignore' });
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return { url, child };
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error(`vite (${mode}) did not start on ${port}`);
}

/* ── Harness ────────────────────────────────────────────────────────────── */
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const outcomes = [];
let session = null;

async function flow(mode, name, fn, { viewport = { width: 1360, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport, locale: 'fr-FR', acceptDownloads: true });
  if (mode === 'http' && session) {
    await context.addInitScript(
      ([token, client]) => {
        if (!window.sessionStorage.getItem('__p5_session')) {
          window.localStorage.setItem('jwt_token', token);
          window.localStorage.setItem('auth_client', client);
          window.sessionStorage.setItem('__p5_session', '1');
        }
      },
      [session.token, JSON.stringify(session.client)],
    );
  }
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (404|409)/.test(m.text())) problems.push(`console: ${m.text()}`);
  });
  const t0 = Date.now();
  try {
    await fn(page, context);
    if (problems.length) throw new Error(problems.join(' | '));
    outcomes.push({ mode, name, ok: true });
    console.log(`✓ ${mode} ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    outcomes.push({ mode, name, ok: false });
    console.log(`✗ ${mode} ${name}: ${e.message.split('\n')[0]}`);
  } finally {
    await page.screenshot({ path: path.join(OUT, `${mode}-${name}.png`), fullPage: false }).catch(() => {});
    await context.close();
  }
}

const expectText = async (page, text, timeout = 10_000) =>
  page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
const card = (page, title) => page.locator('article', { hasText: title }).first();
const must = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const sheet = (page) => page.getByRole('dialog');
/** In-app navigation (the demo data lives in memory: a full page load would reset it). */
const spaGo = (page, to) =>
  page.evaluate((url) => {
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, to);

/* ── Shared steps (both modes) ──────────────────────────────────────────── */
async function cancelFlow(page, app, title, { questions = false, network = true } = {}) {
  await page.goto(`${app}/user/reservationsHistory`);
  const c = card(page, title);
  await c.getByRole('button', { name: 'Annuler' }).click();
  const s = sheet(page);
  await s.getByText(/Vous serez remboursé de|aucun montant n’est prélevé|aucun remboursement/).first().waitFor();
  const confirm = s.getByRole('button', { name: 'Confirmer l’annulation' });
  must(await confirm.isDisabled(), 'confirm must wait for a reason');
  if (questions) {
    await s.getByText('Notre équipe support vous a-t-elle contacté ?').waitFor();
    await s.getByRole('group', { name: 'Notre équipe support vous a-t-elle contacté ?' }).getByRole('button', { name: 'Non' }).click();
    await s.getByLabel('Précisez (facultatif)').first().fill('Aucun appel reçu');
  }
  await s.getByLabel(/Raison de l’annulation/).selectOption('plans_changed');
  await s.getByLabel(/Détails/).fill('Changement de programme');
  const req = network
    ? page.waitForRequest((r) => /client-cancel|\/cancel$/.test(r.url()) && r.method() === 'PATCH')
    : Promise.resolve(null);
  await confirm.click();
  await s.getByText('Réservation annulée').waitFor();
  return req;
}

/* ── http mode ──────────────────────────────────────────────────────────── */
async function httpFlows(app) {
  const fx = fixtures();
  const login = await fetch(`${API}/api/client/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: fx.email, password: fx.password }),
  }).then((r) => r.json());
  session = { token: login.token, client: login.client };

  await flow('http', 'home-rating-prompt', async (page) => {
    await page.goto(`${app}/`);
    const s = sheet(page);
    await s.getByText('Votre dernière location').waitFor({ timeout: 8000 });
    await s.getByText('Fiat 500').waitFor();
    must((await s.getByRole('radiogroup').count()) === 5, 'five criteria');
    must(
      (await page.evaluate((id) => sessionStorage.getItem(`rating_modal_shown_${id}`), fx.clientId)) === 'true',
      'legacy session key written',
    );
    await s.getByRole('button', { name: 'Plus tard' }).click();
    await page.reload();
    await page.waitForTimeout(3000);
    must((await sheet(page).count()) === 0, 'prompt shown once per tab');
  });

  await flow('http', 'cancel-with-preview', async (page) => {
    const previewP = page.waitForResponse((r) => r.url().includes('/cancel-preview'));
    const [preview, req] = await Promise.all([previewP, cancelFlow(page, app, 'Renault Clio')]);
    must((await preview.json()).data?.cancellable === true, 'server preview read');
    const body = req?.postDataJSON();
    must(body?.reason === 'plans_changed' && body.note === 'Changement de programme', 'reason and note sent');
    must(!('alertAnswers' in body), 'no questions far from the pickup');
    await expectText(page, /Remboursement de .* en cours de traitement|effectué sur votre carte/);
    await sheet(page).getByRole('button', { name: 'Fermer' }).last().click();
    await page.getByRole('tab', { name: 'Terminées' }).click();
    await card(page, 'Renault Clio').getByText('Annulée').waitFor();
  });

  await flow('http', 'cancel-within-48h', async (page) => {
    const req = await cancelFlow(page, app, 'Peugeot 208', { questions: true });
    const body = req?.postDataJSON();
    must(body?.alertAnswers?.supportReachedOut === false, 'answers sent');
    must(body.alertAnswers.supportReachedOutNote === 'Aucun appel reçu', 'answer note sent');
  });

  await flow('http', 'extension-request', async (page) => {
    await page.goto(`${app}/user/reservationsHistory`);
    await card(page, 'Dacia Jogger').getByRole('button', { name: 'Prolonger' }).click();
    const s = sheet(page);
    const target = day(65);
    const btn = s.getByRole('button', { name: dayLabel(target), exact: true });
    if (!(await btn.isVisible().catch(() => false))) await s.getByRole('button', { name: 'Mois suivant' }).click();
    await btn.click();
    await s.getByLabel('Heure de retour').selectOption('12:00');
    await s.getByLabel(/Raison/).fill('Vol décalé');
    const req = page.waitForRequest((r) => r.url().includes('/request-extension'));
    await s.getByRole('button', { name: 'Envoyer la demande' }).click();
    const body = (await req).postDataJSON();
    must(body.newReturnDate === target, `local date sent as picked (${body.newReturnDate} vs ${target})`);
    must(body.newReturnTime === '12:00' && body.reason === 'Vol décalé', 'time and reason sent');
    await s.getByText('Demande de prolongation envoyée').waitFor();
    await s.getByText('Nouveau total').waitFor();
    await s.getByRole('button', { name: 'Fermer' }).last().click();
    await card(page, 'Dacia Jogger').getByText('Prolongation demandée').waitFor();
    must((await card(page, 'Dacia Jogger').getByRole('button', { name: 'Prolonger' }).count()) === 0, 'one request only');
  });

  await flow('http', 'voucher-pdf', async (page) => {
    await page.goto(`${app}/user/reservationsHistory`);
    const download = page.waitForEvent('download');
    await card(page, 'Dacia Jogger').getByRole('button', { name: /Télécharger le bon/ }).click();
    const d = await download;
    must(d.suggestedFilename() === 'bon-reservation-CDN-P5E01.pdf', `file name ${d.suggestedFilename()}`);
    const file = await d.path();
    must(fs.readFileSync(file).subarray(0, 5).toString() === '%PDF-', 'a PDF');
  });

  await flow('http', 'rate-past-trip', async (page) => {
    await page.goto(`${app}/user/reservationsHistory?tab=done`);
    const c = card(page, 'Fiat 500');
    await c.getByRole('button', { name: '4 sur 5' }).click();
    const s = sheet(page);
    const groups = s.getByRole('radiogroup');
    must((await groups.count()) === 5, 'five criteria');
    await s.getByRole('radiogroup', { name: 'Propreté' }).getByRole('radio', { name: '5 sur 5' }).click();
    await s.getByRole('button', { name: 'Envoyer mon avis' }).click();
    await s.getByText('Ajoutez un commentaire à votre avis.').waitFor();
    await s.getByLabel(/Votre commentaire/).fill('Voiture propre, agence ponctuelle.');
    const req = page.waitForRequest((r) => /\/api\/cars\/.+\/ratings/.test(r.url()) && r.method() === 'POST');
    await s.getByRole('button', { name: 'Envoyer mon avis' }).click();
    const body = (await req).postDataJSON();
    must(body.service === 4 && body.cleanliness === 5 && body.comment === 'Voiture propre, agence ponctuelle.', 'scores sent');
    await c.getByText(/Merci ! Vous avez donné \d\/5\./).waitFor();
  });

  await flow('http', 'carts', async (page) => {
    await page.goto(`${app}/user/reservationsHistory?tab=cart`);
    const golf = card(page, 'Volkswagen Golf');
    const href = await golf.getByRole('link', { name: 'Reprendre' }).getAttribute('href');
    must(new RegExp(`^/pages/booking-detail/[a-f\\d]{24}\\?resume=${fx.ids.cart}$`).test(href ?? ''), `resume link ${href}`);
    const past = card(page, 'Dacia Sandero Stepway');
    await past.getByText('Dates passées').waitFor();
    must((await past.getByRole('link', { name: 'Reprendre' }).count()) === 0, 'no resume on a past cart');
    await past.getByRole('button', { name: 'Retirer' }).click();
    await expectText(page, 'Réservation retirée.');
    await page.locator('article', { hasText: 'Dacia Sandero Stepway' }).waitFor({ state: 'detached' });
  });

  await flow('http', 'profile-edit', async (page) => {
    await page.goto(`${app}/user/user-profile/profile`);
    await page.getByRole('button', { name: /Informations personnelles/ }).click();
    const s = sheet(page);
    await s.getByLabel('Nom complet').fill('Flows Modifié');
    await s.getByLabel('Date de naissance').fill('1991-03-14');
    await s.getByLabel(/Présentation/).fill('J’aime le désert.');
    await s.locator('input[type=file]').setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    const req = page.waitForRequest((r) => r.url().includes('/profile/update'));
    await s.getByRole('button', { name: 'Enregistrer' }).click();
    must(((await req).headers()['content-type'] ?? '').startsWith('multipart/form-data'), 'multipart with the photo');
    await expectText(page, 'Informations enregistrées.');
    await page.getByRole('heading', { name: 'Flows Modifié' }).waitFor();
    const src = await page.locator('section[aria-label="Votre compte"] img').getAttribute('src');
    must(/\/uploads\/profile-pictures\/profile-\d+\.png$/.test(src ?? ''), `photo shown (${src})`);
    must((await fetch(`${app}${src}`)).status === 200, 'photo served');
    // Remove the photo and restore the name.
    await page.getByRole('button', { name: /Informations personnelles/ }).click();
    await sheet(page).getByRole('button', { name: 'Retirer' }).click();
    await sheet(page).getByLabel('Nom complet').fill('Flows Test');
    await sheet(page).getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('heading', { name: 'Flows Test' }).waitFor();
    must((await page.locator('section[aria-label="Votre compte"] img').count()) === 0, 'photo removed');
  });

  await flow('http', 'reviews-list-delete', async (page) => {
    await page.goto(`${app}/user/user-reviews`);
    await card(page, 'Hyundai Tucson').waitFor();
    await card(page, 'Fiat 500').waitFor(); // rated in the trips flow
    await page.getByText('Note moyenne donnée').first().waitFor();
    await card(page, 'Hyundai Tucson').getByRole('button', { name: 'Supprimer' }).click();
    const req = page.waitForRequest((r) => r.url().includes(`/api/ratings/${fx.ids.review}`) && r.method() === 'DELETE');
    await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
    await req;
    await expectText(page, 'Avis supprimé.');
    await page.locator('article', { hasText: 'Hyundai Tucson' }).waitFor({ state: 'detached' });
    await card(page, 'Fiat 500').waitFor();
  });

  await flow('http', 'partner-mode-agence', async (page) => {
    await page.goto(`${app}/user/user-profile/profile`);
    await page.getByRole('link', { name: /Devenir partenaire/ }).waitFor();
    fixtures('--partner=approved');
    try {
      await page.reload();
      const link = page.getByRole('link', { name: /Mode Agence/ });
      await link.waitFor();
      must((await link.getAttribute('target')) === '_blank', 'opens a new tab');
      must(/^https?:\/\/.+\/sessions\/signin$/.test((await link.getAttribute('href')) ?? ''), 'dashboard URL');
      must((await page.getByRole('link', { name: /Devenir partenaire/ }).count()) === 0, 'replaces Devenir partenaire');
      // The header too (home: the universe switch shows the partner link).
      await page.goto(`${app}/`);
      await page.getByRole('banner').getByRole('link', { name: 'Mode Agence' }).waitFor();
    } finally {
      fixtures('--partner=none');
    }
  });

  await resultsAndUrls('http', app);
}

/* ── Results paging, old URLs, head tags (both modes) ───────────────────── */
async function resultsAndUrls(mode, app) {
  const size = mode === 'mock' ? 6 : PAGE_SIZE;
  await flow(mode, 'results-paging', async (page) => {
    await page.goto(`${app}${results()}`);
    await page.getByRole('heading', { name: new RegExp(`Plus de ${size} modèles`) }).waitFor();
    const cards = page.locator('main article');
    let n = await cards.count();
    must(n === size, `first page ${n}`);
    let pages = 1;
    while (await page.getByRole('button', { name: 'Voir plus de modèles' }).isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Voir plus de modèles' }).click();
      pages += 1;
      await page.waitForFunction(
        (expected) => document.querySelectorAll('main article').length >= expected,
        Math.min(pages * size, 14),
      );
      if (pages > 5) break;
    }
    n = await cards.count();
    must(n === 14, `all models after paging (${n})`);
    await page.getByRole('heading', { name: /14 modèles/ }).waitFor();
    // Head: indexable, French title with the city, canonical per city, ItemList.
    must((await page.title()) === 'Location de voitures à Marrakech · Cardnd', `title ${await page.title()}`);
    must(
      (await page.locator('link[rel=canonical]').getAttribute('href')) ===
        'https://cardnd.com/listings/listing-grid?city=Marrakech',
      'canonical',
    );
    must((await page.locator('meta[name=robots]').count()) === 0, 'indexable');
    must((await page.locator('script[type="application/ld+json"]').textContent()).includes('"ItemList"'), 'ItemList');
  });

  await flow(mode, 'old-urls', async (page) => {
    // type=bikes → motos.
    await page.goto(`${app}/listings/listing-grid?city=Marrakech&type=bikes&startDate=${day(30)}&returnDate=${day(33)}`);
    await page.getByRole('radio', { name: 'Motos', checked: true }).or(page.getByRole('button', { name: 'Motos', pressed: true })).first().waitFor();
    // Sitemap slug and old transmission value.
    await page.goto(`${app}/listings/listing-grid/suv-44?city=Marrakech&transmission=Automatic`);
    await page.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: /SUV \/ 4×4/, pressed: true }).waitFor();
    await page.getByRole('heading', { name: /modèle/ }).waitFor();
    must(
      (await page.locator('link[rel=canonical]').getAttribute('href')) === 'https://cardnd.com/listings/listing-grid/suv-44',
      'slug canonical',
    );
    await page.goto(`${app}/listings/listing-grid/economy?city=Marrakech`);
    await page.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: /Économique/, pressed: true }).waitFor();
    await page.goto(`${app}/listings/listing-grid/standard?city=Marrakech`);
    await page.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: /Toutes/, pressed: true }).waitFor();
    // Redirects.
    await page.goto(`${app}/index`);
    await page.waitForURL(`${app}/`);
    await page.goto(`${app}/user/reservations`);
    await page.waitForURL(/\/user\/reservationsHistory$/);
    await page.goto(`${app}/authentication/login?redirectTo=%2Fjoin-us`);
    await page.waitForURL(/\/authentication\/login\?redirect=%2Fjoin-us$/);
    // Vehicle page: old `pickup` / `return` keys reach the shared search.
    await page.goto(`${app}/listings/listing-grid?city=Marrakech&pickup=${day(40)}&return=${day(44)}`);
    await page.getByRole('heading', { name: /modèle/ }).waitFor();
    const eyebrow = await page.locator('.t-eyebrow').first().textContent();
    const d40 = new Intl.DateTimeFormat('fr-FR', { day: 'numeric' }).format(new Date(`${day(40)}T12:00:00`));
    must(eyebrow?.includes(`${d40} →`), `pickup/return applied (${eyebrow})`);
    // Experiences: city, date and category id from an old link.
    if (mode === 'http') {
      const cats = await (await fetch(`${API}/api/categories`)).json();
      const cat = cats.find((c) => c.type === 'activities' && /Excursions/.test(c.name));
      await page.goto(`${app}/activities?city=Marrakech&date=${day(12)}&categoryId=${cat._id}`);
      await page.waitForURL(/\/activities$/);
      await page.getByRole('button', { name: new RegExp(cat.name.replace(/[&]/g, '.')), pressed: true }).first().waitFor();
    }
  });

  await flow(mode, 'private-pages-noindex', async (page) => {
    for (const p of ['/user/reservationsHistory', '/user/user-wishlist', '/user/user-profile/profile', '/user/user-reviews', '/user/user-messages']) {
      await page.goto(`${app}${p}`);
      await page.locator('meta[name=robots][content*="noindex"]').first().waitFor({ state: 'attached' });
    }
    await page.goto(`${app}/join-us`);
    await page.waitForFunction(() => document.title.includes('Devenir partenaire'));
    must((await page.locator('meta[name=robots]').count()) === 0, 'partner page indexable');
  });
}

/* ── mock mode ──────────────────────────────────────────────────────────── */
async function mockFlows(app) {
  await flow('mock', 'cancel-extend-rate', async (page) => {
    await cancelFlow(page, app, 'Hyundai Tucson', { network: false });
    await sheet(page).getByRole('button', { name: 'Fermer' }).last().click();
    await page.goto(`${app}/user/reservationsHistory?tab=done`);
    await card(page, 'Dacia Duster').getByRole('button', { name: '5 sur 5' }).click();
    await sheet(page).getByLabel(/Votre commentaire/).fill('Parfait.');
    await sheet(page).getByRole('button', { name: 'Envoyer mon avis' }).click();
    await card(page, 'Dacia Duster').getByText('Merci ! Vous avez donné 5/5.').waitFor();
    await spaGo(page, '/user/user-reviews');
    await card(page, 'Dacia Duster').waitFor();
    await card(page, 'Renault Clio').getByRole('button', { name: 'Supprimer' }).click();
    await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
    await page.locator('article', { hasText: 'Renault Clio' }).waitFor({ state: 'detached' });
  });

  await flow('mock', 'extension-and-voucher', async (page) => {
    await page.goto(`${app}/user/reservationsHistory`);
    const download = page.waitForEvent('download');
    await card(page, 'Hyundai Tucson').getByRole('button', { name: /Télécharger le bon/ }).click();
    must((await download).suggestedFilename() === 'bon-reservation-CDN-47391.pdf', 'demo voucher');
    await card(page, 'Hyundai Tucson').getByRole('button', { name: 'Prolonger' }).click();
    const s = sheet(page);
    const first = s.getByRole('grid').getByRole('button', { disabled: false }).first();
    await first.click();
    await s.getByRole('button', { name: 'Envoyer la demande' }).click();
    await s.getByText('Demande de prolongation envoyée').waitFor();
    await s.getByRole('button', { name: 'Fermer' }).last().click();
    await card(page, 'Hyundai Tucson').getByText('Prolongation demandée').waitFor();
  });

  await flow('mock', 'cart-and-profile', async (page) => {
    await page.goto(`${app}/user/reservationsHistory?tab=cart`);
    const href = await card(page, 'Peugeot 208').getByRole('link', { name: 'Reprendre' }).getAttribute('href');
    must(href === '/pages/booking-detail/208?resume=c-208', `demo resume link ${href}`);
    await page.goto(`${app}/user/user-profile/profile`);
    await page.getByRole('button', { name: /Informations personnelles/ }).click();
    await sheet(page).getByLabel('Nom complet').fill('Amine Demo');
    await sheet(page).getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('heading', { name: 'Amine Demo' }).waitFor();
    must((await page.getByText('Notifications').count()) === 0, 'placeholder row removed');
  });

  await resultsAndUrls('mock', app);
}

/* ── Run ────────────────────────────────────────────────────────────────── */
const servers = [];
try {
  if (MODES.includes('http')) {
    const s = await startServer('http', 5290);
    servers.push(s);
    await httpFlows(s.url);
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', 5390);
    servers.push(s);
    await mockFlows(s.url);
  }
} finally {
  await browser.close();
  for (const s of servers) s.child.kill();
}

const failed = outcomes.filter((r) => !r.ok);
console.log(`\n${outcomes.length - failed.length}/${outcomes.length} flows passed`);
process.exit(failed.length ? 1 : 0);
