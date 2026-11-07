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
 *   English (P12) — the same pages with English chosen (`cardnd.lang`, the stored-language init script of
 *     e2e/i18n-flows.mjs): a second fixture client (p12.en.flows@cardnd.test, bookings shifted) in http mode and
 *     the demo data in mock mode; headings, dates («Fri 13 Nov»), plurals, «1,196 MAD» money, and screenshots
 *     of every page on desktop and mobile (en-*.png) with a horizontal-overflow check.
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/account-flows.mjs     # both modes
 *   MODES=mock node e2e/account-flows.mjs                                    # one mode
 *   ONLY=en- node e2e/account-flows.mjs                                      # flows whose name matches
 *   ACCOUNT_PORTS=5320,5325 node e2e/account-flows.mjs                       # first dev-server ports tried (http,mock)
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
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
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

const fixturesFor = (email, ...args) =>
  JSON.parse(
    execFileSync('node', ['e2e/account-fixtures.cjs', email, ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, LOCAL_API_URL: API },
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .at(-1),
  );
const fixtures = (...args) => fixturesFor(EMAIL, ...args);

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
  // Own process group: stopping it also stops the Vite child of npx.
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: ROOT, env, stdio: 'ignore', detached: true });
  child.kill = () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      /* already stopped */
    }
    return true;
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
  child.kill();
  throw new Error(`vite (${mode}) did not start on ${port}`);
}

/* ── Harness ────────────────────────────────────────────────────────────── */
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const outcomes = [];
let session = null;

/** The stored-language init script (e2e/i18n-flows.mjs): the app boots in English. */
const ENGLISH = () => {
  try {
    localStorage.setItem('cardnd.lang', '"en"');
  } catch {
    /* about:blank */
  }
};
const MOBILE = { viewport: { width: 390, height: 844 }, mobile: true };

/**
 * One flow in a fresh context. `lang: 'en'` boots the app in English; `auth` is the http session to seed
 * (default: the French fixture client; null: signed out); `mobile` emulates a phone.
 */
async function flow(mode, name, fn, { viewport = { width: 1360, height: 900 }, lang = 'fr', auth = session, mobile = false } = {}) {
  if (ONLY && !ONLY.test(name)) return;
  const context = await browser.newContext({
    viewport,
    locale: lang === 'en' ? 'en-GB' : 'fr-FR',
    acceptDownloads: true,
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
  });
  if (lang === 'en') await context.addInitScript(ENGLISH);
  if (mode === 'http' && auth) {
    await context.addInitScript(
      ([token, client]) => {
        if (!window.sessionStorage.getItem('__p5_session')) {
          window.localStorage.setItem('jwt_token', token);
          window.localStorage.setItem('auth_client', client);
          window.sessionStorage.setItem('__p5_session', '1');
        }
      },
      [auth.token, JSON.stringify(auth.client)],
    );
  }
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (404|409)/.test(m.text())) problems.push(`console: ${m.text()}`);
    // A message key missing from a catalogue (dev builds warn, then show the key).
    if (/\[i18n\] missing key/.test(m.text())) problems.push(`console: ${m.text()}`);
  });
  const t0 = Date.now();
  try {
    await fn(page, context);
    if (problems.length) throw new Error(problems.join(' | '));
    outcomes.push({ mode, name, ok: true });
    console.log(`✓ ${mode} ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    outcomes.push({ mode, name, ok: false });
    console.log(`✗ ${mode} ${name}: ${e.message.split('\n').slice(0, 3).join(' | ')}`);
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

  await flow('http', 'experience-payment-labels', async (page) => {
    // TR-09: held on the card until the provider confirms → «pré-autorisés»; charged → «payés», in the card's currency.
    await page.goto(`${app}/user/reservationsHistory`);
    const ourika = page.locator('article', { hasText: 'Ourika' });
    await ourika.filter({ hasText: /· 280\sMAD pré-autorisés/ }).first().waitFor();
    await ourika.filter({ hasText: /· 26,20\s€ payés/ }).first().waitFor();
    must((await ourika.count()) === 2, `two experience trips, got ${await ourika.count()}`);
  });

  await flow('http', 'confirmation-cross-sell', async (page) => {
    // API-ACT-16: «Complétez votre séjour» lists the booking city's experiences open during the stay.
    const req = page.waitForRequest((r) => r.url().includes('/api/client/cross-sell/activities?'));
    await page.goto(`${app}/pages/booking-success?id=${fx.ids.extend}`);
    const q = new URL((await req).url()).searchParams;
    must(q.get('city') === 'Marrakech' && q.get('limit') === '3', `query ${q}`);
    must(q.get('from')?.startsWith(day(60)) && q.get('to')?.startsWith(day(63)), `stay ${q.get('from')} → ${q.get('to')}`);
    const rail = page.locator('section', { has: page.getByRole('heading', { name: 'Complétez votre séjour.' }) });
    await rail.getByRole('link', { name: /dès/ }).first().waitFor();
    must((await rail.getByRole('link', { name: /dès/ }).count()) === 3, 'three experiences');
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
    // The profile row (the footer has its own «Devenir partenaire» link since Decision 108).
    await page.getByRole('main').getByRole('link', { name: /Devenir partenaire/ }).waitFor();
    fixtures('--partner=approved');
    try {
      await page.reload();
      const link = page.getByRole('link', { name: /Mode Agence/ });
      await link.waitFor();
      must((await link.getAttribute('target')) === '_blank', 'opens a new tab');
      must(/^https?:\/\/.+\/sessions\/signin$/.test((await link.getAttribute('href')) ?? ''), 'dashboard URL');
      must(
        (await page.getByRole('main').getByRole('link', { name: /Devenir partenaire/ }).count()) === 0,
        'replaces Devenir partenaire',
      );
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
    // Head: indexable, French title with the city, ItemList; Marrakech canonicalises onto its landing page (Decision 110).
    must((await page.title()) === 'Location de voitures à Marrakech · Cardnd', `title ${await page.title()}`);
    must(
      (await page.locator('link[rel=canonical]').getAttribute('href')) === 'https://cardnd.com/location-voiture/marrakech',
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
    // The old category URL canonicalises to its city × category page (Decision 114); with a query it stays the results.
    must(
      (await page.locator('link[rel=canonical]').getAttribute('href')) ===
        'https://cardnd.com/location-voiture/marrakech/suv-4x4',
      'slug canonical',
    );
    await page.goto(`${app}/listings/listing-grid/economy?city=Marrakech`);
    await page.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: /Économique/, pressed: true }).waitFor();
    await page.goto(`${app}/listings/listing-grid/standard?city=Marrakech`);
    await page.getByRole('group', { name: 'Catégories' }).getByRole('button', { name: /Toutes/, pressed: true }).waitFor();
    // Bare old sitemap URL → the Marrakech category page (Decision 114).
    await page.goto(`${app}/listings/listing-grid/luxury`);
    await page.waitForURL(/\/location-voiture\/marrakech\/luxe$/);
    await page.getByRole('heading', { level: 1, name: /Location de voiture de luxe à Marrakech/ }).waitFor();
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

/* ── English (P12) ──────────────────────────────────────────────────────── */
const EN_EMAIL = 'p12.en.flows@cardnd.test';
/** The English client's future bookings sit 20 days after the French client's (same seeded cars). */
const EN_SHIFT = 20;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const noon = (iso) => new Date(`${iso}T12:00:00`);
/** British short day as the app writes it (date-fns enGB): «Fri 13 Nov». */
const enDay = (iso) => {
  const d = noon(iso);
  return `${WEEKDAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
/** «Friday 13 November» (calendar day names, extension hint). */
const enDayLong = (iso) => {
  const d = noon(iso);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
/** «13 → 17 Nov», «30 Oct → 2 Nov». */
const enRange = (a, b) => {
  const s = noon(a);
  const e = noon(b);
  const m = (d) => MONTHS[d.getMonth()].slice(0, 3);
  return s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()
    ? `${s.getDate()} → ${e.getDate()} ${m(e)}`
    : `${s.getDate()} ${m(s)} → ${e.getDate()} ${m(e)}`;
};
/** English money: «1,196 MAD» (comma thousands, MAD after the number). */
const enMoney = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} MAD`;
/** Text with the no-break spaces of amounts read as plain spaces. */
const norm = (s) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const textOf = async (loc) => norm(await loc.textContent());
const EN_MONEY = /\d{1,3}(,\d{3})*(\.\d\d)?\sMAD/;
const FRENCH_MONEY = /\d[\u202f ]\d{3}\sMAD|\d,\d\d\sMAD/;

/** English screenshot of the current state (e2e/.out/account/en-<name>.png), and no sideways scroll. */
async function shot(page, mode, name) {
  await page.waitForTimeout(250);
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  must(scroll <= width + 1, `${name}: horizontal overflow (${scroll} > ${width})`);
  await page.screenshot({ path: path.join(OUT, `${mode}-en-${name}.png`), fullPage: true });
}

/** No French interface word left on the page (server content excluded by the caller's choice of page). */
async function noFrenchUi(page, words) {
  const body = norm(await page.locator('body').innerText());
  for (const w of words) must(!body.includes(w), `French text left: «${w}»`);
}

async function englishHttpFlows(app) {
  const fx = fixturesFor(EN_EMAIL, `--shift=${EN_SHIFT}`);
  const login = await fetch(`${API}/api/client/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: fx.email, password: fx.password }),
  }).then((r) => r.json());
  const auth = { token: login.token, client: login.client };
  const en = { lang: 'en', auth };
  const sd = (n) => day(n + EN_SHIFT);

  await flow(
    'http',
    'en-home-rating-prompt',
    async (page) => {
      await page.goto(`${app}/`);
      const s = sheet(page);
      await s.getByText('Your last rental').waitFor({ timeout: 8000 });
      await s.getByRole('heading', { name: 'How was your rental?' }).waitFor();
      for (const c of ['Service', 'Vehicle condition', 'Value for money', 'Performance', 'Cleanliness'])
        await s.getByRole('radiogroup', { name: c }).waitFor();
      await s.getByLabel(/Your comment/).waitFor();
      await s.getByRole('button', { name: 'Later' }).click();
    },
    en,
  );

  await flow(
    'http',
    'en-trips-cancel-preview',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory`);
      await page.getByRole('heading', { level: 1, name: 'My trips' }).waitFor();
      must((await page.title()).startsWith('My trips'), `title ${await page.title()}`);
      const tabs = page.getByRole('tablist', { name: 'Bookings' });
      await tabs.getByRole('tab', { name: /^Upcoming · \d+$/ }).waitFor();
      await tabs.getByRole('tab', { name: 'Completed', exact: true }).waitFor();
      await tabs.getByRole('tab', { name: 'To pay · 2' }).waitFor();
      const clio = card(page, 'Renault Clio');
      await clio.getByText('Confirmed', { exact: true }).waitFor();
      // «Place · Fri 13 Nov · 10:00 → Tue 17 Nov · 10:00»
      await clio.getByText(`${enDay(sd(50))} · 10:00 → ${enDay(sd(54))} · 10:00`).waitFor();
      await clio.getByText('Booking voucher · CDN-P5C01').waitFor();
      await shot(page, 'http', 'trips-desktop');
      await clio.getByRole('button', { name: 'Cancel', exact: true }).click();
      const s = sheet(page);
      await s.getByRole('heading', { name: 'Cancel this booking?' }).waitFor();
      await s.getByText('Refund', { exact: true }).waitFor();
      const preview = s.getByText(/You will be refunded|nothing is taken|no refund applies/);
      await preview.waitFor();
      const previewText = await textOf(preview);
      must(
        /^You will be refunded \d{1,3}(,\d{3})*(\.\d\d)? MAD( of the [\d,.]+ MAD paid)?, under the cancellation terms\.$/.test(previewText),
        `English preview (${previewText})`,
      );
      // The amount above the sentence is in the English money format too.
      must(EN_MONEY.test(await textOf(s.locator('b').first())), 'refund amount «1,196 MAD»');
      must(!FRENCH_MONEY.test(norm(await s.innerText())), 'no French amount');
      await s.getByText(`Renault Clio · ${enDay(sd(50))} · 10:00 → ${enDay(sd(54))} · 10:00`).waitFor();
      const confirm = s.getByRole('button', { name: 'Confirm cancellation' });
      must(await confirm.isDisabled(), 'confirm waits for a reason');
      const options = await s.getByLabel(/Reason for cancelling/).locator('option').allTextContents();
      must(
        options.join('|') ===
          'Select a reason|I found a cheaper offer|My plans changed|Support didn’t contact me in time|The vehicle doesn’t suit my needs|Other',
        `reasons ${options.join('|')}`,
      );
      await s.getByLabel(/Reason for cancelling/).selectOption('plans_changed');
      await s.getByLabel('Details (optional)').fill('Change of plans');
      await s.getByRole('button', { name: 'Keep my booking' }).waitFor();
      const req = page.waitForRequest((r) => /client-cancel|\/cancel$/.test(r.url()) && r.method() === 'PATCH');
      await confirm.click();
      must((await req).postDataJSON()?.reason === 'plans_changed', 'reason sent');
      await s.getByText('Booking cancelled').waitFor();
      const outcome = await textOf(s.getByText(/Refund of|Nothing was taken|no refund applies/));
      must(
        /Refund of \d{1,3}(,\d{3})*(\.\d\d)? MAD (being processed|\(\d+%\) made to your card)|Nothing was taken|no refund applies/.test(outcome),
        `English outcome (${outcome})`,
      );
      await s.getByRole('button', { name: 'Close' }).last().click();
      await page.getByRole('tab', { name: 'Completed', exact: true }).click();
      await card(page, 'Renault Clio').getByText('Cancelled', { exact: true }).waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-experience-payment-labels',
    async (page) => {
      // TR-09 in English: «pre-authorised» while held, «paid» once charged (the stamped euro amount).
      await page.goto(`${app}/user/reservationsHistory`);
      const ourika = page.locator('article', { hasText: 'Ourika' });
      await ourika.filter({ hasText: /· 280\sMAD pre-authorised/ }).first().waitFor();
      await ourika.filter({ hasText: /· €26\.20 paid/ }).first().waitFor();
      must(!/pré-autorisés|payés/.test(norm(await page.locator('main').innerText())), 'no French label');
    },
    en,
  );

  await flow(
    'http',
    'en-confirmation-cross-sell',
    async (page) => {
      const req = page.waitForRequest((r) => r.url().includes('/api/client/cross-sell/activities?'));
      await page.goto(`${app}/pages/booking-success?id=${fx.ids.extend}`);
      const q = new URL((await req).url()).searchParams;
      must(q.get('from')?.startsWith(sd(60)) && q.get('to')?.startsWith(sd(63)), `stay ${q.get('from')} → ${q.get('to')}`);
      const rail = page.locator('section', { has: page.getByRole('heading', { name: 'Complete your stay.' }) });
      await rail.getByText('Experiences in Marrakech').waitFor();
      await rail.getByRole('link', { name: /, from [\d,]+ MAD \/ (person|vehicle)$/ }).first().waitFor();
      must((await rail.getByRole('link', { name: / from / }).count()) === 3, 'three experiences');
      await shot(page, 'http', 'confirmation-cross-sell-desktop');
    },
    en,
  );

  await flow(
    'http',
    'en-cancel-within-48h',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory`);
      await card(page, 'Peugeot 208').getByRole('button', { name: 'Cancel', exact: true }).click();
      const s = sheet(page);
      await s.getByText(/our pickup is in less than (24|48) hours/).waitFor();
      for (const q of ['Did our support team contact you?', 'Did you find a cheaper vehicle elsewhere?', 'Have your plans changed?'])
        await s.getByRole('group', { name: q }).waitFor();
      await s.getByRole('group', { name: 'Did our support team contact you?' }).getByRole('button', { name: 'No' }).click();
      await s.getByLabel('Tell us more (optional)').first().fill('No call received');
      await s.getByLabel(/Reason for cancelling/).selectOption('support_no_contact');
      await shot(page, 'http', 'cancel-48h-desktop');
      const req = page.waitForRequest((r) => /client-cancel|\/cancel$/.test(r.url()) && r.method() === 'PATCH');
      await s.getByRole('button', { name: 'Confirm cancellation' }).click();
      const body = (await req).postDataJSON();
      must(body?.alertAnswers?.supportReachedOut === false && body.alertAnswers.supportReachedOutNote === 'No call received', 'answers sent');
      await s.getByText('Booking cancelled').waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-extension-voucher',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory`);
      const jogger = card(page, 'Dacia Jogger');
      // Voucher: reference, PIN hidden then shown, the PDF.
      await jogger.getByText('Booking voucher · CDN-P5E01').waitFor();
      must((await textOf(jogger.getByText(/^PIN/))).endsWith('hidden'), 'PIN hidden');
      await jogger.getByRole('button', { name: 'Show' }).click();
      await jogger.getByText('PIN 135790').waitFor();
      await jogger.getByRole('button', { name: 'Hide' }).waitFor();
      const download = page.waitForEvent('download');
      await jogger.getByRole('button', { name: 'Download booking voucher CDN-P5E01 (PDF)' }).click();
      must((await download).suggestedFilename() === 'bon-reservation-CDN-P5E01.pdf', 'voucher PDF');
      // Extension.
      await jogger.getByRole('button', { name: 'Extend' }).click();
      const s = sheet(page);
      await s.getByRole('heading', { name: 'Extend the rental' }).waitFor();
      await s.getByText('Pickup', { exact: true }).waitFor();
      await s.getByText(`${enDay(sd(60))} · 10:00`).waitFor();
      await s.getByText('Current return').waitFor();
      await s.getByText(`${enDay(sd(63))} · 10:00`).waitFor();
      await s.getByText(`From ${enDay(sd(64))} to ${enDay(sd(93))} (30 days at most)`).waitFor();
      const target = sd(65);
      const btn = s.getByRole('button', { name: enDayLong(target), exact: true });
      if (!(await btn.isVisible().catch(() => false))) await s.getByRole('button', { name: 'Next month' }).click();
      await btn.click();
      await s.getByText(`Return on ${enDayLong(target)}`).waitFor();
      await s.getByLabel('Return time').selectOption('12:00');
      await s.getByLabel('Reason (optional)').fill('Flight moved');
      await s.getByText(/once per booking/).waitFor();
      const req = page.waitForRequest((r) => r.url().includes('/request-extension'));
      await s.getByRole('button', { name: 'Send the request' }).click();
      const body = (await req).postDataJSON();
      must(body.newReturnDate === target && body.newReturnTime === '12:00', 'date and time sent');
      await s.getByText('Extension request sent').waitFor();
      await s.getByText(`${enDay(target)} · 12:00`).waitFor();
      const total = await textOf(s.getByText('New total').locator('xpath=following-sibling::b'));
      must(/^\d{1,3}(,\d{3})* MAD$/.test(total), `new total in English money (${total})`);
      await s.getByRole('button', { name: 'Close' }).last().click();
      await jogger.getByText('Extension requested').waitFor();
      const line = await textOf(jogger.getByText(/^Return requested on/));
      must(line.startsWith(`Return requested on ${enDay(target)} · 12:00`) && line.endsWith(' · awaiting the agency'), `line ${line}`);
      must((await jogger.getByRole('button', { name: 'Extend' }).count()) === 0, 'one request only');
    },
    en,
  );

  await flow(
    'http',
    'en-rate-past-trip',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory?tab=done`);
      const c = card(page, 'Fiat 500');
      await c.getByText('Completed', { exact: true }).waitFor();
      await c.getByText(` · ${enRange(day(-20), day(-17))}`).waitFor();
      await c.getByText('How was your rental?').waitFor();
      await c.getByText('Service · Vehicle condition · Value for money · Performance · Cleanliness').waitFor();
      await c.getByRole('link', { name: 'Book again' }).waitFor();
      await shot(page, 'http', 'trips-done-desktop');
      await c.getByRole('group', { name: 'Overall rating' }).getByRole('button', { name: '4 out of 5' }).click();
      const s = sheet(page);
      await s.getByRole('heading', { name: 'How was your rental?' }).waitFor();
      await s.getByRole('radiogroup', { name: 'Cleanliness' }).getByRole('radio', { name: '5 out of 5' }).click();
      await s.getByRole('button', { name: 'Send my review' }).click();
      await s.getByText('Add a comment to your review.').waitFor();
      await s.getByLabel(/Your comment/).fill('Clean car, punctual agency.');
      const req = page.waitForRequest((r) => /\/api\/cars\/.+\/ratings/.test(r.url()) && r.method() === 'POST');
      await s.getByRole('button', { name: 'Send my review' }).click();
      must((await req).postDataJSON().cleanliness === 5, 'scores sent');
      await expectText(page, 'Thank you for your review!');
      await c.getByText(/^Thank you! You gave \d\/5\.$/).waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-carts',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory?tab=cart`);
      const golf = card(page, 'Volkswagen Golf');
      await golf.getByText('Payment to complete').waitFor();
      await golf.getByRole('link', { name: 'Resume' }).waitFor();
      must((await textOf(golf.getByText(/→/))) === `${enRange(sd(70), sd(72))} · ${enMoney(1496)}`, 'dates and «1,496 MAD»');
      await golf.getByText('Until the payment is made, the request is not sent to the agencies.').waitFor();
      const past = card(page, 'Dacia Sandero Stepway');
      await past.getByText('Dates passed').waitFor();
      await past.getByText('The dates of this booking have passed: it can no longer be paid.').waitFor();
      must((await past.getByRole('link', { name: 'Resume' }).count()) === 0, 'no resume on a past cart');
      await shot(page, 'http', 'trips-cart-desktop');
      await past.getByRole('button', { name: 'Remove' }).click();
      await expectText(page, 'Booking removed.');
      await page.locator('article', { hasText: 'Dacia Sandero Stepway' }).waitFor({ state: 'detached' });
      await page.getByRole('tab', { name: 'To pay · 1' }).waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-profile-edit',
    async (page) => {
      await page.goto(`${app}/user/user-profile/profile`);
      await page.getByRole('heading', { level: 1, name: 'Your profile' }).waitFor();
      must((await page.title()).startsWith('Your profile'), `title ${await page.title()}`);
      const account = page.getByRole('region', { name: 'Your account' });
      await account.getByText(new RegExp(`^Member since (${MONTHS.join('|')}) \\d{4}$`)).waitFor();
      await account.getByText('bookings', { exact: true }).waitFor();
      await account.getByText('favourites', { exact: true }).waitFor();
      await page.getByRole('link', { name: /^My bookings\s*\d+ upcoming/ }).waitFor();
      // English plural for 0: «0 saved vehicles».
      await page.getByRole('link', { name: /^Favourites\s*0 saved vehicles/ }).waitFor();
      await page.getByRole('link', { name: /^Messages\s*No unread messages/ }).waitFor();
      await page.getByRole('button', { name: /^Language and currency\s*English · MAD/ }).waitFor();
      await page.getByRole('button', { name: /^Security\s*Password and sign-in/ }).waitFor();
      await page.getByRole('link', { name: /^Join as a partner\s*Are you an agency\? Join Cardnd/ }).waitFor();
      await page.getByRole('link', { name: /^Support\s*24\/7 · chat and WhatsApp/ }).waitFor();
      await page.getByRole('button', { name: new RegExp(`^Sign out\\s*Signed in as ${EN_EMAIL.replace(/\./g, '\\.')}`) }).waitFor();
      await shot(page, 'http', 'profile-desktop');
      // «Personal information»: labels, validation in English, an unsupported photo, then a save.
      await page.getByRole('button', { name: /^Personal information\s*Name, phone, email/ }).click();
      const s = sheet(page);
      await s.getByRole('heading', { name: 'Personal information' }).waitFor();
      await s.getByText('Your email is how you sign in: to change it, contact support.').waitFor();
      for (const l of ['Full name', 'Email', 'Phone', 'Date of birth', 'Introduction (optional)']) await s.getByLabel(l, { exact: true }).waitFor();
      await s.getByLabel('Full name').fill('A');
      await s.getByLabel('Phone').fill('abc');
      await s.getByRole('button', { name: 'Save' }).click();
      await s.getByText('Enter your full name.').waitFor();
      await s.getByText('Enter a valid phone number.').waitFor();
      await s.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
      await s.getByText('Image format not supported. Use JPG, PNG, WEBP or HEIC.').waitFor();
      await shot(page, 'http', 'profile-edit-desktop');
      await s.getByLabel('Full name').fill('Flows English');
      await s.getByLabel('Phone').fill('+212612345678');
      await s.getByRole('button', { name: 'Save' }).click();
      await expectText(page, 'Details saved.');
      await page.getByRole('heading', { name: 'Flows English' }).waitFor();
      // «Security».
      await page.getByRole('button', { name: /^Security/ }).click();
      await sheet(page).getByRole('heading', { name: 'Change your password' }).waitFor();
      must((await textOf(sheet(page).getByText(/^We send a 6-digit code to/))) ===
        `We send a 6-digit code to ${EN_EMAIL}. Then enter it with your new password.`, 'security text');
      await sheet(page).getByRole('button', { name: 'Get a code' }).waitFor();
      await sheet(page).getByRole('button', { name: 'Close' }).first().click();
    },
    en,
  );

  await flow(
    'http',
    'en-reviews-delete',
    async (page) => {
      await page.goto(`${app}/user/user-reviews`);
      await page.getByRole('heading', { level: 1, name: 'My reviews' }).waitFor();
      await card(page, 'Fiat 500').waitFor(); // rated in the trips flow
      await page.getByText('2 reviews', { exact: true }).waitFor();
      await page.getByText('Average rating given · 2 reviews').waitFor();
      const summary = page.getByRole('region', { name: 'Summary of your reviews' });
      must(/^\d\.\d$/.test(await textOf(summary.locator('b').first())), 'score with a decimal point');
      for (const c of ['Vehicle condition', 'Cleanliness', 'Performance', 'Service', 'Value for money'])
        await summary.getByText(c, { exact: true }).waitFor();
      const filters = page.getByRole('group', { name: 'Filter your reviews' });
      for (const f of ['All', '5 stars', '4 stars', 'Most recent']) await filters.getByRole('button', { name: f }).waitFor();
      await card(page, 'Hyundai Tucson').getByText(new RegExp(`^Review published on \\d{1,2} (${MONTHS.join('|')}) \\d{4}$`)).waitFor();
      await shot(page, 'http', 'reviews-desktop');
      await card(page, 'Hyundai Tucson').getByRole('button', { name: 'Delete' }).click();
      const s = sheet(page);
      await s.getByRole('heading', { name: 'Delete this review?' }).waitFor();
      must((await textOf(s.getByText(/^Your review of/))) === 'Your review of Hyundai Tucson will no longer be visible. This cannot be undone.', 'delete text');
      await s.getByRole('button', { name: 'Keep' }).waitFor();
      await s.getByRole('button', { name: 'Delete' }).click();
      await expectText(page, 'Review deleted.');
      await page.locator('article', { hasText: 'Hyundai Tucson' }).waitFor({ state: 'detached' });
      // English singular.
      await page.getByText('1 review', { exact: true }).waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-favourites-empty',
    async (page) => {
      await page.goto(`${app}/user/user-wishlist`);
      await page.getByRole('heading', { level: 1, name: 'Your favourites' }).waitFor();
      await page.getByText('0 saved vehicles', { exact: true }).waitFor();
      await page.getByText('No favourites yet').waitFor();
      await page.getByText('Tap the heart on a vehicle to find it here.').waitFor();
      await page.getByRole('link', { name: 'Browse vehicles' }).waitFor();
    },
    en,
  );

  await flow(
    'http',
    'en-partner-agency-mode',
    async (page) => {
      await page.goto(`${app}/user/user-profile/profile`);
      await page.getByRole('main').getByRole('link', { name: /Join as a partner/ }).waitFor();
      fixturesFor(EN_EMAIL, '--partner=approved');
      try {
        await page.reload();
        await page.getByRole('link', { name: /^Agency mode\s*Your agency dashboard/ }).waitFor();
        must(
          (await page.getByRole('main').getByRole('link', { name: /Join as a partner/ }).count()) === 0,
          'replaces Join as a partner',
        );
      } finally {
        fixturesFor(EN_EMAIL, '--partner=none');
      }
    },
    en,
  );

  await flow(
    'http',
    'en-signed-out-gates',
    async (page) => {
      const gates = [
        ['/user/reservationsHistory', 'Your trips are waiting', 'Sign in to find your bookings, your QR vouchers and your pending carts.'],
        ['/user/user-wishlist', 'Keep the ones you love', 'Sign in to save vehicles and find them on all your devices.'],
        ['/user/user-reviews', 'Your reviews', 'Sign in to find the reviews you left after your rentals.'],
        ['/user/user-messages', 'Your conversations', 'Sign in to talk with Cardnd support and with the agency that confirms your booking.'],
      ];
      for (const [url, title, text] of gates) {
        await page.goto(`${app}${url}`);
        await page.getByRole('heading', { name: title }).waitFor();
        await page.getByText(text).waitFor();
        await page.getByRole('main').getByRole('link', { name: 'Sign in' }).waitFor();
      }
      await page.goto(`${app}/user/user-profile/profile`);
      await page.getByRole('region', { name: 'Sign in' }).getByRole('heading', { name: 'Welcome to Cardnd' }).waitFor();
      await page.getByRole('main').getByRole('link', { name: 'Create an account' }).waitFor();
      await page.getByRole('button', { name: /^Language and currency\s*English · MAD/ }).waitFor();
    },
    { lang: 'en', auth: null },
  );
}

/** The demo data in English, desktop and mobile: every account page, its sheets, screenshots for the layout. */
async function englishMockFlows(app) {
  await flow(
    'mock',
    'en-trips-sheets',
    async (page) => {
      await page.goto(`${app}/user/reservationsHistory`);
      await page.getByRole('heading', { level: 1, name: 'My trips' }).waitFor();
      const tucson = card(page, 'Hyundai Tucson');
      await tucson.getByText(`${enDay(day(40))} · 09:00 → ${enDay(day(44))} · 09:00`).waitFor();
      await tucson.getByText('Booking voucher · CDN-47391').waitFor();
      await page.getByRole('tab', { name: 'To pay · 1' }).waitFor();
      await noFrenchUi(page, ['Annuler', 'Prolonger', 'Confirmée', 'Bon de réservation', 'Afficher', 'À venir', 'Terminées', 'Mes voyages']);
      // Cancel: the demo preview in English.
      await tucson.getByRole('button', { name: 'Cancel', exact: true }).click();
      await sheet(page).getByText(/You will be refunded|nothing is taken|no refund applies/).waitFor();
      await sheet(page).getByRole('button', { name: 'Keep my booking' }).click();
      // Extension: an English calendar.
      await tucson.getByRole('button', { name: 'Extend' }).click();
      const s = sheet(page);
      await s.getByText(`From ${enDay(day(45))} to ${enDay(day(74))} (30 days at most)`).waitFor();
      await s.getByRole('button', { name: enDayLong(day(45)), exact: true }).waitFor();
      await s.getByRole('button', { name: 'Cancel', exact: true }).click();
      // Completed: rate the Duster.
      await page.getByRole('tab', { name: 'Completed', exact: true }).click();
      const duster = card(page, 'Dacia Duster');
      await duster.getByText(`Dakhla · ${enRange(day(-19), day(-14))}`).waitFor();
      await duster.getByRole('button', { name: '5 out of 5' }).click();
      await sheet(page).getByLabel(/Your comment/).fill('Perfect.');
      await sheet(page).getByRole('button', { name: 'Send my review' }).click();
      await duster.getByText('Thank you! You gave 5/5.').waitFor();
      // Carts.
      await page.getByRole('tab', { name: 'To pay · 1' }).click();
      must((await textOf(card(page, 'Peugeot 208').getByText(/→/))) === `${enRange(day(58), day(60))} · ${enMoney(690)}`, 'cart line');
      // «Mes avis» (same tab: the demo data keeps the new review): 2 reviews.
      await spaGo(page, '/user/user-reviews');
      await page.getByText('2 reviews', { exact: true }).waitFor();
      await page.getByText('Average rating given · 2 reviews').waitFor();
      must((await textOf(page.getByRole('region', { name: 'Summary of your reviews' }).locator('b').first())) === '5.0', 'score «5.0»');
    },
    { lang: 'en' },
  );

  await flow(
    'mock',
    'en-profile-favourites-messages',
    async (page) => {
      await page.goto(`${app}/user/user-profile/profile`);
      await page.getByRole('region', { name: 'Your account' }).getByText('Member since March 2025').waitFor();
      await page.getByRole('link', { name: /^Favourites\s*2 saved vehicles/ }).waitFor();
      await page.getByRole('link', { name: /^Messages\s*1 unread message/ }).waitFor();
      await page.getByRole('link', { name: /^Messages/ }).getByLabel('1 unread').waitFor();
      await page.goto(`${app}/user/user-wishlist`);
      await page.getByRole('heading', { level: 1, name: 'Your favourites' }).waitFor();
      await page.getByText('2 saved vehicles', { exact: true }).waitFor();
      await page.goto(`${app}/user/user-reviews`);
      await page.getByText('1 review', { exact: true }).waitFor();
      await page.getByText('Average rating given · 1 review').waitFor();
      // Messages: list, empty pane, composer, suggestions, typing, empty send.
      await page.goto(`${app}/user/user-messages`);
      await page.getByRole('heading', { level: 1, name: 'Your messages' }).waitFor();
      await page.getByText('Select a conversation').waitFor();
      await page.getByText('Cardnd support and partner agencies.').waitFor();
      await page.getByText('Your messages with the agency go through Cardnd.').waitFor();
      await page.getByRole('list', { name: 'Conversations' }).getByText('Unread', { exact: true }).waitFor({ state: 'attached' });
      await page.getByRole('button', { name: /Support Cardnd/ }).click();
      await page.getByRole('log', { name: 'Conversation with Support Cardnd' }).getByText('Today', { exact: true }).waitFor();
      const field = page.getByLabel('Your message');
      must((await field.getAttribute('placeholder')) === 'Write a message…', 'placeholder');
      for (const q of ['Change my dates', 'Delivery to my address', 'Get my invoice', 'Cancel a booking'])
        await page.getByRole('button', { name: q }).waitFor();
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      await expectText(page, 'Write your message.');
      await page.getByRole('button', { name: 'Get my invoice' }).click();
      await page.getByRole('log').getByText('Get my invoice').waitFor();
      await page.getByRole('status', { name: 'Typing' }).waitFor({ timeout: 5000 });
      await noFrenchUi(page, ['Écrire un message', 'Aujourd’hui', 'Modifier mes dates', 'Envoyer']);
    },
    { lang: 'en' },
  );

  // Layout: every page and sheet in English, desktop and mobile (screenshots e2e/.out/account/mock-en-*.png).
  const pages = [
    ['trips', '/user/reservationsHistory'],
    ['trips-done', '/user/reservationsHistory?tab=done'],
    ['trips-cart', '/user/reservationsHistory?tab=cart'],
    ['trips-guest', '/user/reservationsHistory?as=guest'],
    ['favourites', '/user/user-wishlist'],
    ['profile', '/user/user-profile/profile'],
    ['profile-guest', '/user/user-profile/profile?as=guest'],
    ['reviews', '/user/user-reviews'],
    ['messages', '/user/user-messages'],
    ['messages-thread', '/user/user-messages?thread=support'],
  ];
  for (const [vp, opts] of [
    ['desktop', {}],
    ['mobile', MOBILE],
  ]) {
    await flow(
      'mock',
      `en-layout-${vp}`,
      async (page) => {
        for (const [name, url] of pages) {
          await page.goto(`${app}${url}`);
          await page.getByRole('main').waitFor();
          await page.waitForLoadState('networkidle');
          await shot(page, 'mock', `${name}-${vp}`);
        }
        // Sheets.
        const open = async (name, url, action) => {
          await page.goto(`${app}${url}`);
          await action();
          await sheet(page).waitFor();
          await page.waitForTimeout(400);
          await shot(page, 'mock', `${name}-${vp}`);
        };
        const tucson = () => card(page, 'Hyundai Tucson');
        await open('sheet-cancel', '/user/reservationsHistory', () => tucson().getByRole('button', { name: 'Cancel', exact: true }).click());
        await open('sheet-extend', '/user/reservationsHistory', () => tucson().getByRole('button', { name: 'Extend' }).click());
        await open('sheet-rate', '/user/reservationsHistory?tab=done', () => card(page, 'Dacia Duster').getByRole('button', { name: '4 out of 5' }).click());
        await open('sheet-profile', '/user/user-profile/profile', () => page.getByRole('button', { name: /^Personal information/ }).click());
        await open('sheet-security', '/user/user-profile/profile', () => page.getByRole('button', { name: /^Security/ }).click());
        await open('sheet-delete-review', '/user/user-reviews', () => card(page, 'Renault Clio').getByRole('button', { name: 'Delete' }).click());
      },
      { lang: 'en', ...opts },
    );
  }
}

/* ── Run ────────────────────────────────────────────────────────────────── */
const servers = [];
// First ports tried (the next free one is used): ACCOUNT_PORTS=5320,5325 keeps them in a given range.
const [HTTP_FROM, MOCK_FROM] = (process.env.ACCOUNT_PORTS ?? '5290,5390').split(',').map(Number);
try {
  if (MODES.includes('http')) {
    const s = await startServer('http', HTTP_FROM);
    servers.push(s);
    await httpFlows(s.url);
    await englishHttpFlows(s.url);
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', MOCK_FROM);
    servers.push(s);
    await mockFlows(s.url);
    await englishMockFlows(s.url);
  }
} finally {
  await browser.close();
  for (const s of servers) s.child.kill();
}

const failed = outcomes.filter((r) => !r.ok);
console.log(`\n${outcomes.length - failed.length}/${outcomes.length} flows passed`);
process.exit(failed.length ? 1 : 0);
