#!/usr/bin/env node
/**
 * Browser flows of the experience booking (P6), in Chromium:
 *
 *   http mode — a Vite dev server with VITE_DATA_SOURCE=http on the LOCAL backend (scripts/local-backend), with the
 *   test activity of `e2e/experience-fixtures.cjs` (Essaouira) and its own client:
 *     list → detail (canonical URL, head tags) → date + start time + participants → sign-in → checkout →
 *     free-entry request (blocked, survives a reload, approved) → ages + waiver + terms → card step →
 *     close and pay again (one reservation) → success; then the provider confirms → voucher, PDF, tickets;
 *     old checkout link (`date`, `time`, `pax`, `opt`) → pickup place + questions → paid;
 *     favourites (heart on the card and on the detail page).
 *   mock mode — list → detail → checkout → demo card step (close, reopen) → success; favourites; head tags.
 *
 * Stripe is never reached: `https://js.stripe.com/v3` is answered with a minimal fake Stripe.js. The reservation is
 * created by the real backend; its 502 (dummy local Stripe key) is turned into a 201 carrying a fake client secret,
 * and `/api/payments/finalize` is answered as Stripe would let it (card authorised).
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/experience-flows.mjs     # both modes
 *   MODES=mock node e2e/experience-flows.mjs                                    # one mode
 *
 * Screenshots: e2e/.out/experiences/<mode>-<flow>.png. Exit code 1 when a flow fails.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/experiences');
fs.mkdirSync(OUT, { recursive: true });
const API = (process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API)) throw new Error('experience flows run against a local backend only');
const MODES = (process.env.MODES ?? 'http,mock').split(',');

const fixtures = (...args) =>
  JSON.parse(
    execFileSync('node', [path.join(ROOT, 'e2e/experience-fixtures.cjs'), ...args], {
      cwd: ROOT,
      env: { ...process.env, LOCAL_API_URL: API },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .pop(),
  );

/* ── Fake Stripe.js (same as e2e/payment-flows.mjs) ─────────────────────── */
const FAKE_STRIPE = `
(function () {
  function Stripe(key) {
    return {
      _registerWrapper: function () {}, registerAppInfo: function () {},
      // react-stripe-js checks these exist before accepting the object.
      createToken: function () {}, createPaymentMethod: function () {}, confirmCardPayment: function () {},
      elements: function (options) {
        window.__stripeSecret = options && options.clientSecret;
        return {
          update: function () {}, fetchUpdates: function () { return Promise.resolve({}); },
          submit: function () { return Promise.resolve({}); }, getElement: function () { return null; },
          create: function (type) {
            var handlers = {};
            return {
              mount: function (node) {
                var el = typeof node === 'string' ? document.querySelector(node) : node;
                el.innerHTML = '<div data-fake-stripe="' + type + '" style="padding:16px;border:1px solid #ccc;border-radius:12px">Carte de test (Stripe simulé)</div>';
                setTimeout(function () { (handlers.ready || []).forEach(function (f) { f({ elementType: type }); }); }, 30);
              },
              on: function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return this; },
              off: function () { return this; },
              update: function () {}, destroy: function () {}, unmount: function () {}, focus: function () {}, blur: function () {}, clear: function () {}, collapse: function () {},
            };
          },
        };
      },
      confirmPayment: function () {
        var id = (window.__stripeSecret || '').split('_secret')[0];
        return Promise.resolve({ paymentIntent: { id: id, status: 'requires_capture' } });
      },
    };
  }
  Stripe.version = 3;
  window.Stripe = Stripe;
})();
`;

/* ── Dev servers ────────────────────────────────────────────────────────── */
async function startServer(mode, port) {
  const env = { ...process.env, VITE_DATA_SOURCE: mode, VITE_MOCK_LATENCY: '60', VITE_API_PROXY: API };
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
const results = [];

async function flow(mode, name, fn, { viewport = { width: 1360, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport, locale: 'fr-FR' });
  const page = await context.newPage();
  const problems = [];
  const net = { creates: 0, finalizes: 0, ids: [] };
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Expected: the backend's 502 is rewritten; refused quotes (409/422) and requests are shown in French on the page.
    if (/status of (401|404|409|422|429|502|503)|js\.stripe\.com|ERR_FAILED|net::/.test(t)) return;
    problems.push(`console: ${t}`);
  });
  await page.route('https://js.stripe.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_STRIPE }),
  );
  if (mode === 'http') {
    await page.route('**/api/client/activity-reservations', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      net.creates += 1;
      const res = await route.fetch();
      const body = await res.json().catch(() => null);
      if (res.status() !== 502 || !body?.reservation?._id) return route.fulfill({ response: res });
      const id = body.reservation._id;
      net.ids.push(id);
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          reservation: body.reservation,
          payment: {
            clientSecret: `pi_e2e_${id}_secret_x`,
            paymentIntentId: `pi_e2e_${id}`,
            zeroFee: false,
            amount: body.reservation.totalPrice,
            currency: 'mad',
          },
        }),
      });
    });
    await page.route('**/api/payments/finalize', async (route) => {
      net.finalizes += 1;
      const { paymentIntentId } = route.request().postDataJSON();
      const id = String(paymentIntentId).replace(/^pi_e2e_/, '');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, paymentStatus: 'requires_capture', authorized: true, reservationId: id }),
      });
    });
  }
  const started = Date.now();
  const label = `${mode} · ${name}`;
  try {
    await fn(page, net);
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ name: label, ok: true });
    console.log(`✓ ${label} (${Date.now() - started} ms)`);
  } catch (e) {
    results.push({ name: label, ok: false, error: String(e.message ?? e) });
    console.log(`✗ ${label}\n   ${String(e.message ?? e).split('\n').join('\n   ')}`);
  } finally {
    await page
      .screenshot({ path: path.join(OUT, `${mode}-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`), fullPage: true })
      .catch(() => {});
    await context.close();
  }
}

const text = (page, t, timeout = 15_000) => page.getByText(t, { exact: false }).first().waitFor({ state: 'visible', timeout });
const dialog = (page) => page.getByRole('dialog').last();
function assert(cond, message) {
  if (!cond) throw new Error(message);
}
const day = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function signIn(page, app, who) {
  await page.goto(`${app}/authentication/login?step=email`);
  await page.getByLabel('E-mail *', { exact: true }).fill(who.email);
  await page.getByLabel('Mot de passe *', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

async function head(page) {
  return page.evaluate(() => ({
    title: document.title,
    canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') ?? null,
    robots: document.querySelector('meta[name=robots]')?.getAttribute('content') ?? null,
    ld: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => {
      const j = JSON.parse(s.textContent || 'null');
      return (Array.isArray(j) ? j : [j]).map((x) => x?.['@type']);
    }),
  }));
}

const visibleButton = (page, name) => page.locator('button:visible', { hasText: name }).first();
const pay = (page) => page.locator('form button[type=submit]:visible', { hasText: 'Payer' }).first();
const check = async (page, name) => {
  const box = page.getByRole('checkbox', { name });
  await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  if (!(await box.isChecked())) await box.check({ force: true });
};

/* ── http mode ──────────────────────────────────────────────────────────── */
async function httpFlows(app, fx) {
  const who = { email: fx.email, password: fx.password };
  let bookedId = null;

  await flow('http', 'list → detail → date, time, party → sign-in → free entry → pay (close, reopen) → success', async (page, net) => {
    // Old `/activities?city=` link: the list of the city.
    await page.goto(`${app}/activities?city=Essaouira`);
    await page.waitForURL(/\/activities$/);
    await page.getByRole('button', { name: /Médina d’Essaouira.*dès/ }).waitFor();
    const listHead = await head(page);
    assert(listHead.canonical === 'https://cardnd.com/activities' && !listHead.robots, `list head: ${JSON.stringify(listHead)}`);
    assert(listHead.ld.includes('ItemList'), 'list JSON-LD ItemList');
    await page.getByRole('button', { name: /Médina d’Essaouira.*dès/ }).click();
    // Canonical public URL, one GET of the activity.
    await page.waitForURL(new RegExp(`/activities/essaouira/[^/]+/${fx.publicId}`));
    await text(page, 'Choisissez votre formule');
    const detailHead = await head(page);
    assert(detailHead.canonical?.endsWith(`/${fx.publicId}`) && !detailHead.robots, `detail head: ${JSON.stringify(detailHead)}`);
    assert(['TouristTrip', 'Product', 'BreadcrumbList'].every((t) => detailHead.ld.includes(t)), `detail JSON-LD ${detailHead.ld}`);

    // Second open day of the strip, then 15:00 among the server's departures; one child.
    const days = page.locator('[aria-label="Date"] button:not([disabled])');
    await days.nth(1).click();
    await page.getByRole('group', { name: 'Heure de départ' }).getByRole('button', { name: '15:00' }).click();
    await page.waitForURL(/time=15%3A00/);
    await page.getByRole('button', { name: 'Ajouter : Enfants' }).click();
    await page.waitForURL(/children=1/);
    await text(page, 'Réserver · 750 MAD');
    await visibleButton(page, /^Réserver ·/).click();

    // Guest → sign-in → back to the checkout with the same selection.
    await page.waitForURL(/\/authentication\/login/);
    await page.getByRole('button', { name: /e-mail et mot de passe/ }).click();
    await page.getByLabel('E-mail *', { exact: true }).fill(who.email);
    await page.getByLabel('Mot de passe *', { exact: true }).fill(who.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await page.waitForURL(/\/activities\/checkout\//, { timeout: 15_000 });
    await text(page, 'Votre expérience');
    const coHead = await head(page);
    assert(coHead.robots === 'noindex, nofollow', 'checkout noindex');
    await text(page, '· 15:00');
    await text(page, '2 adultes · 1 enfant');

    // Free entry: ticking blocks the payment; the request survives a reload (legacy key L10).
    await check(page, /Demander la gratuité/);
    await text(page, 'Le paiement s’ouvre quand le prestataire a accepté');
    assert(await pay(page).isDisabled(), 'payment blocked while the free entry is requested');
    await page.getByLabel(/Référence du justificatif/).fill('Certificat de résidence n° 7');
    await page.getByRole('button', { name: 'Envoyer la demande' }).click();
    await text(page, 'Demande envoyée, en attente du prestataire');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('activity-eligibility:')));
    assert(keys.length === 1, `one L10 key: ${keys}`);
    const parsed = JSON.parse(keys[0].slice('activity-eligibility:'.length));
    assert(parsed[0] === fx.activityId && parsed[1] === fx.options.free && parsed[2] === true, `L10 key ${keys[0]}`);
    assert(JSON.stringify(parsed[4]) === '{"adults":2,"children":1,"infants":0}', `L10 party ${keys[0]}`);
    const requestId = await page.evaluate((k) => localStorage.getItem(k), keys[0]);
    await page.reload();
    await text(page, 'Demande envoyée, en attente du prestataire');
    assert(await pay(page).isDisabled(), 'still blocked after a reload');

    fixtures(`--approve=${requestId}`);
    await page.getByRole('button', { name: 'Actualiser' }).click();
    await text(page, 'Gratuité accordée');
    await text(page, 'Payer 600 MAD');

    // The provider's details (ages: adult companion), waiver, terms.
    const ages = page.getByLabel('Âge *');
    await ages.nth(0).fill('41');
    await ages.nth(1).fill('39');
    await ages.nth(2).fill('9');
    await check(page, /décharge de responsabilité/);
    await check(page, /Conditions générales/);
    await pay(page).click();
    await dialog(page).getByText('Carte de test (Stripe simulé)').waitFor();
    // Close the card step, pay again: the same reservation reopens (F8).
    await dialog(page).getByRole('button', { name: 'Fermer' }).last().click();
    await pay(page).click();
    await dialog(page).getByText('Carte de test (Stripe simulé)').waitFor();
    assert(net.creates === 1, `one reservation, got ${net.creates} creates`);
    await dialog(page).getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/\/activities\/booking-success\//, { timeout: 15_000 });
    assert(net.finalizes === 1, 'finalized once');
    await text(page, 'Confirmation en cours');
    await text(page, 'Votre carte est pré-autorisée');
    await page.waitForTimeout(300);
    const doneHead = await head(page);
    assert(doneHead.robots === 'noindex, nofollow', 'success noindex');
    bookedId = net.ids[0];
    assert(bookedId && page.url().endsWith(bookedId), 'success page of the booking');
  });

  await flow('http', 'provider confirms → voucher QR, PIN, PDF, tickets resend', async (page) => {
    assert(bookedId, 'previous flow booked');
    fixtures(`--confirm=${bookedId}`, '--tickets');
    await signIn(page, app, who);
    await page.goto(`${app}/activities/booking-success/${bookedId}`);
    await text(page, 'Paiement effectué');
    await page.locator('b:visible', { hasText: /^CRD-EX-/ }).first().waitFor();
    assert(await page.getByRole('img', { name: /QR code de la réservation/ }).count(), 'QR code');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le bon (PDF)' }).click();
    const file = await download;
    assert(/^cardnd-voucher-CRD-EX-.+\.pdf$/.test(file.suggestedFilename()), file.suggestedFilename());
    await text(page, 'Vos billets d’entrée sont prêts');
    await page.getByRole('button', { name: 'Renvoyer les billets par e-mail' }).click();
    // No mail transport locally: the server answers 502 after recording the attempt, then 429 within the minute.
    await text(page, /Billets renvoyés|Envoi impossible/);
    await page.getByRole('button', { name: 'Renvoyer les billets par e-mail' }).click();
    await text(page, 'Patientez une minute');
  });

  await flow('http', 'old checkout link (date, time, pax, opt) → hotel pickup + questions → paid', async (page, net) => {
    await signIn(page, app, who);
    const date = day(40);
    await page.goto(`${app}/activities/checkout/${fx.activityId}?date=${date}&time=09:00&pax=2&opt=${fx.options.pickup}`);
    await text(page, 'Avec prise en charge');
    await text(page, '2 adultes');
    await text(page, '· 09:00');
    await check(page, /décharge de responsabilité/);
    await check(page, /Conditions générales/);
    await page.getByLabel('Âge *').nth(0).fill('45');
    await page.getByLabel('Âge *').nth(1).fill('44');
    await pay(page).click();
    await text(page, 'Choisissez votre point de prise en charge');
    await text(page, 'Réponse obligatoire');
    assert(net.creates === 0, 'nothing created without a pickup and the answers');
    await page.getByRole('radio', { name: /Diabat/ }).click();
    await text(page, 'Diabat · hôtels de la plage · supplément 50 MAD');
    await text(page, 'Payer 650 MAD');
    await page.getByLabel('Régime alimentaire *').selectOption('Végétarien');
    await pay(page).click();
    await dialog(page).getByRole('button', { name: /Pré-autoriser 650/ }).click();
    await page.waitForURL(/\/activities\/booking-success\//, { timeout: 15_000 });
    assert(net.creates === 1, `one reservation, got ${net.creates}`);
    await text(page, 'Confirmation en cours');
  });

  await flow('http', 'favourites: heart on the card and on the detail page', async (page) => {
    await signIn(page, app, who);
    const token = await page.evaluate(() => localStorage.getItem('jwt_token'));
    const wish = async () =>
      (await (await fetch(`${API}/api/activity-wishlist`, { headers: { Authorization: `Bearer ${token}` } })).json()).map(
        (a) => a._id,
      );
    const before = (await wish()).includes(fx.activityId);
    await page.goto(`${app}/activities?city=Essaouira`);
    const heart = page.getByRole('button', { name: /(Ajouter|Retirer) Médina d’Essaouira.*favoris/ }).first();
    await heart.click();
    await text(page, before ? 'Retiré des favoris' : 'Ajouté aux favoris');
    await page.waitForTimeout(500);
    assert((await wish()).includes(fx.activityId) === !before, 'card heart toggles the activity wishlist');
    await page.goto(`${app}/activities/details/${fx.activityId}`);
    await page.waitForURL(new RegExp(`/${fx.publicId}$`));
    // The heart shows the server's state once the favourites are read.
    const detailHeart = page
      .getByRole('button', { name: before ? /Ajouter Médina d’Essaouira.*favoris/ : /Retirer Médina d’Essaouira.*favoris/ })
      .first();
    await detailHeart.waitFor({ timeout: 10_000 });
    assert((await detailHeart.getAttribute('aria-pressed')) === String(!before), 'detail heart shows the state');
    await detailHeart.click();
    await page.waitForTimeout(800);
    assert((await wish()).includes(fx.activityId) === before, 'detail heart toggles back');
  });
}

/* ── mock mode ──────────────────────────────────────────────────────────── */
async function mockFlows(app) {
  await flow('mock', 'list → detail → checkout → demo card step (close, reopen) → success', async (page) => {
    await page.goto(`${app}/activities`);
    await page.getByRole('button', { name: /Agafay.*dès/ }).waitFor();
    const listHead = await head(page);
    assert(listHead.canonical === 'https://cardnd.com/activities', 'list canonical');
    await page.getByRole('button', { name: /Agafay.*dès/ }).click();
    await page.waitForURL(/\/activities\/details\/agafay/);
    await text(page, 'Choisissez votre formule');
    const detailHead = await head(page);
    assert(detailHead.ld.includes('TouristTrip') && detailHead.ld.includes('Product'), 'detail JSON-LD');
    await page.getByRole('radio', { name: /Dromadaire et dîner-spectacle/ }).click();
    await page.waitForURL(/pack=agafay-p1/);
    await visibleButton(page, /^Réserver ·/).click();
    await page.waitForURL(/\/activities\/checkout\/agafay/);
    await text(page, 'Votre expérience');
    assert((await head(page)).robots === 'noindex, nofollow', 'checkout noindex');
    await check(page, /Conditions générales/);
    await pay(page).click();
    await dialog(page).getByText('Mode démonstration').waitFor();
    await dialog(page).getByRole('button', { name: 'Fermer' }).last().click();
    await pay(page).click();
    await dialog(page).getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/\/activities\/booking-success\//);
    await text(page, 'Paiement effectué');
    await text(page, 'Télécharger le bon (PDF)');
  });

  await flow('mock', 'departure times (transfer) and the free entry (Majorelle)', async (page) => {
    await page.goto(`${app}/activities/details/transfert`);
    await page.getByRole('group', { name: 'Heure de départ' }).getByRole('button', { name: '20:00' }).click();
    await page.waitForURL(/time=20%3A00/);
    await page.goto(`${app}/activities/checkout/majorelle?date=${day(30)}&pack=majorelle-p0&adults=1&children=1`);
    await check(page, /Demander la gratuité/);
    await page.getByLabel(/Référence du justificatif/).fill('Carte de résident');
    await page.getByRole('button', { name: 'Envoyer la demande' }).click();
    await text(page, 'Demande envoyée');
    assert(await pay(page).isDisabled(), 'blocked while pending');
    await page.waitForTimeout(3200);
    await page.getByRole('button', { name: 'Actualiser' }).click();
    await text(page, 'Gratuité accordée');
  });

  await flow('mock', 'favourites toggle', async (page) => {
    await page.goto(`${app}/activities/details/ourika`);
    const heart = page.getByRole('button', { name: /Ajouter Vallée de l’Ourika.*favoris/ }).first();
    await heart.click();
    await text(page, 'Ajouté aux favoris');
    // The demo data lives in the page: check the state in place (no reload).
    await page.getByRole('button', { name: /Retirer Vallée de l’Ourika.*favoris/ }).first().waitFor();
    await page.getByRole('button', { name: /Retirer Vallée de l’Ourika.*favoris/ }).first().click();
    await text(page, 'Retiré des favoris');
  });

  await flow(
    'mock',
    'mobile: detail sticky bar → checkout',
    async (page) => {
      await page.goto(`${app}/activities/details/agafay`);
      await visibleButton(page, /^Réserver$/).click();
      await page.waitForURL(/\/activities\/checkout\/agafay/);
      await text(page, 'Votre expérience');
    },
    { viewport: { width: 390, height: 844 } },
  );
}

const servers = [];
try {
  if (MODES.includes('http')) {
    const fx = fixtures();
    const s = await startServer('http', 5195);
    servers.push(s);
    await httpFlows(s.url, fx);
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', 5196);
    servers.push(s);
    await mockFlows(s.url);
  }
} finally {
  await browser.close();
  for (const s of servers) s.child.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
