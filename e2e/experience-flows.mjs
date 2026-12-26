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
 *   English (P12) — the same pages with the stored language (`cardnd.lang` = "en", as e2e/i18n-flows.mjs):
 *     http: list → detail → date, time, party → sign-in → free entry (refused, asked again, approved) → ages, waiver,
 *     terms → card step → pending success; provider confirms → voucher, PDF, tickets; mobile old link → hotel pickup +
 *     questions → paid; quad: radius pickup, drivers and passengers, form errors.
 *     mock: list → search sheet → detail → checkout → demo card → success; free entry and age rules; mobile sticky
 *     bars; switching the language on the detail page re-renders labels, dates and prices.
 *     Headings, dates («Fri 13 Nov»), plurals («1 adult», «4 adults»), prices («1,350 MAD») and the free-entry states
 *     are asserted in English; server content (titles, option titles, provider questions) stays French.
 *
 * Stripe is never reached: `https://js.stripe.com/v3` is answered with a minimal fake Stripe.js. The reservation is
 * created by the real backend; its 502 (dummy local Stripe key) is turned into a 201 carrying a fake client secret,
 * and `/api/payments/finalize` is answered as Stripe would let it (card authorised).
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/experience-flows.mjs     # both modes
 *   MODES=mock node e2e/experience-flows.mjs                                    # one mode
 *   HTTP_PORT=5350 MOCK_PORT=5351 node e2e/experience-flows.mjs                 # other dev-server ports
 *
 * Screenshots: e2e/.out/experiences/<mode>-<flow>.png, and the English steps e2e/.out/experiences/<mode>-en-<step>-<viewport>.png
 * (desktop and mobile, to check the layout with the English strings). Exit code 1 when a flow fails.
 *   LANGS=fr | LANGS=en       # only the French or the English flows (default: both)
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
const LANGS = (process.env.LANGS ?? 'fr,en').split(',');
/** The visitor chose English before (stored preference, Decision 93): the first render is English. */
const ENGLISH = () => localStorage.setItem('cardnd.lang', '"en"');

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

async function flow(mode, name, fn, { viewport = { width: 1360, height: 900 }, lang = 'fr', store = lang === 'en' } = {}) {
  if (!LANGS.includes(lang)) return;
  const mobile = viewport.width < 500;
  const context = await browser.newContext({
    viewport,
    locale: lang === 'en' ? 'en-GB' : 'fr-FR',
    // The English mobile flows emulate a phone (as the visual states do); the French flows keep their context.
    ...(mobile && lang === 'en' ? { isMobile: true, hasTouch: true } : {}),
  });
  if (store) await context.addInitScript(ENGLISH);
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
  const label = `${mode} · ${lang === 'en' ? 'en · ' : ''}${name}`;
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
/** A step of an English flow, full page, for the layout review (desktop or mobile by the viewport). */
const snap = async (page, mode, step) => {
  await page.waitForTimeout(250);
  const vp = (page.viewportSize()?.width ?? 1360) < 500 ? 'mobile' : 'desktop';
  await page.screenshot({ path: path.join(OUT, `${mode}-en-${step}-${vp}.png`), fullPage: true });
};
/** No element wider than the viewport (longer English strings must not cause a horizontal scroll). */
async function noHorizontalScroll(page, where) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  assert(o.sw <= o.cw, `${where}: horizontal scroll (${o.sw} > ${o.cw})`);
}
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
    await page.getByRole('link', { name: /Médina d’Essaouira.*dès/ }).waitFor();
    const listHead = await head(page);
    assert(listHead.canonical === 'https://cardnd.com/activities' && !listHead.robots, `list head: ${JSON.stringify(listHead)}`);
    assert(listHead.ld.includes('ItemList'), 'list JSON-LD ItemList');
    // API-ACT-1: the rated test activity shows the clients' rating (4,5 from 2; not the seeded review), the other none.
    const rated = page.getByRole('link', { name: /^Balade à dos de dromadaire.*, dès 400\sMAD \/ pers\., noté 4,5 sur 5 \(2 avis\)$/ });
    await rated.waitFor();
    await rated.getByText('4,5 (2)').waitFor();
    assert(
      !/noté/.test((await page.getByRole('link', { name: /^Médina d’Essaouira.*dès/ }).getAttribute('aria-label')) ?? ''),
      'no rating on an unrated card',
    );
    const crossSell = page.waitForRequest((r) => r.url().includes('/api/client/cross-sell/activities?') && r.url().includes('city=Essaouira'));
    await page.getByRole('link', { name: /Médina d’Essaouira.*dès/ }).click();
    // Canonical public URL, one GET of the activity.
    await page.waitForURL(new RegExp(`/activities/essaouira/[^/]+/${fx.publicId}`));
    await text(page, 'Choisissez votre formule');
    // AC-02: options on the new price plans show the server's price (they read «0 MAD / pers.» before).
    for (const name of ['Visite guidée', 'Avec prise en charge', 'Quad en duo'])
      await page.getByRole('radio', { name: new RegExp(`^${name}.*300\\sMAD / pers\\.$`) }).waitFor();
    // API-ACT-16: «Autres expériences à Essaouira» from the cross-sell endpoint (the current activity left out).
    await crossSell;
    const more = page.locator('section', { has: page.getByRole('heading', { name: 'Autres expériences à Essaouira.' }) });
    await more.getByRole('link', { name: /^Balade à dos de dromadaire/ }).waitFor();
    assert((await more.getByRole('link', { name: /^Médina d’Essaouira/ }).count()) === 0, 'rail without the current activity');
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

  await flow('http', 'reference option, group price, clients’ rating and the rail (AC-02, AC-06…AC-10)', async (page) => {
    const ref = fx.reference;
    await page.goto(`${app}/activities/details/${ref.activityId}`);
    await page.waitForURL(new RegExp(`/activities/essaouira/[^/]+/${ref.publicId}`));
    await text(page, 'Choisissez votre formule');
    // The server's reference option (`fromPriceOptionId`) is selected first; «Le plus populaire» stays on the default.
    const sunset = page.getByRole('radio', { name: /^Balade au coucher du soleil.*400\sMAD \/ pers\.$/ });
    await sunset.waitFor();
    assert((await sunset.getAttribute('aria-checked')) === 'true', 'reference option selected');
    await page.getByRole('radio', { name: /^Balade courte.*Le plus populaire.*150\sMAD \/ pers\.$/ }).waitFor();
    // A flat group price reads as the group's total, not per person.
    await page.getByRole('radio', { name: /^Balade privée.*1\s200\sMAD \/ groupe$/ }).waitFor();
    await page.getByText(/^400\sMAD$/).first().waitFor(); // «À partir de 400 MAD / pers.»
    await text(page, 'Réserver · 800 MAD');
    // «Avis»: the clients' rating.
    await page.getByRole('img', { name: /^Note des voyageurs\s:\s4[.,]5 sur 5$/ }).waitFor();
    await text(page, '2 avis');
    const more = page.locator('section', { has: page.getByRole('heading', { name: 'Autres expériences à Essaouira.' }) });
    await more.getByRole('link', { name: /^Médina d’Essaouira.*dès 300\sMAD \/ pers\.$/ }).waitFor();
    await page.getByRole('radio', { name: /^Balade privée/ }).click();
    await page.waitForURL(new RegExp(`pack=${ref.options.private}`));
    await text(page, 'Réserver · 1 200 MAD');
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

/* ── English (P12) ──────────────────────────────────────────────────────── */
/** «Fri 13 Nov» (Decision 94). */
const EN_DAY = '[A-Z][a-z]{2} \\d{1,2} [A-Z][a-z]{2}';
/** The day strip's buttons: «Friday 13 November, available». */
const EN_DAY_LABEL = /^[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+, (full|available|few places left)$/;
const WEEKDAY = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/;
const payEn = (page) => page.locator('form button[type=submit]:visible', { hasText: 'Pay' }).first();
/** Mobile: the checkout's «Pay» is the sticky bar's (the form's own button is hidden). */
const payMobile = (page) => page.locator('button[type=submit]:visible', { hasText: /^Pay/ }).first();
const requestId = (page) =>
  page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('activity-eligibility:'));
    return k ? localStorage.getItem(k) : null;
  });

async function signInEn(page, app, who) {
  await page.goto(`${app}/authentication/login?step=email`);
  await page.getByLabel('Email *', { exact: true }).fill(who.email);
  await page.getByLabel('Password *', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

/** The visitor's way (e2e/i18n-flows.mjs): header «Langue et devise» / «Language and currency» → the language. */
async function pickLanguage(page, label) {
  await page.getByRole('button', { name: /^(Langue et devise|Language and currency)$/ }).first().click();
  const prefs = page.getByRole('dialog', { name: /^(Langue et devise|Language and currency)$/ });
  await prefs.getByRole('radio', { name: new RegExp(`^${label}`) }).click();
  await page.keyboard.press('Escape');
}

async function httpFlowsEn(app, fx) {
  const who = { email: fx.email, password: fx.password };
  let bookedId = null;
  const en = { lang: 'en' };

  await flow(
    'http',
    'list → detail → date, time, party → sign-in → free entry (refused, asked again, approved) → pay → pending',
    async (page, net) => {
      await page.goto(`${app}/activities?city=Essaouira`);
      await page.waitForURL(/\/activities$/);
      const card = page.getByRole('link', { name: /^Médina d’Essaouira.*, from [\d,]+ MAD \/ person$/ });
      await card.waitFor();
      assert((await page.evaluate(() => document.documentElement.lang)) === 'en', 'html lang en');
      const listHead = await head(page);
      assert(listHead.title === 'Experiences and excursions in Essaouira · Cardnd', `list title: ${listHead.title}`);
      await page.getByRole('heading', { name: 'Choose your adventure.' }).waitFor();
      const eyebrow = (await page.getByText(/departing from Essaouira$/).first().textContent()).trim();
      const n = Number(eyebrow.split(' ')[0]);
      assert(eyebrow === `${n} ${n === 1 ? 'experience' : 'experiences'} departing from Essaouira`, `eyebrow: ${eyebrow}`);
      await text(page, 'Verified providers'); // the hero's trust row (its three ticks were removed, Decision 130)
      await noHorizontalScroll(page, 'list');
      await snap(page, 'http', 'list');

      await card.click();
      await page.waitForURL(new RegExp(`/activities/essaouira/[^/]+/${fx.publicId}`));
      await page.getByRole('heading', { name: 'Choose your option' }).waitFor();
      const crumbs = await page.evaluate(() =>
        [...document.querySelectorAll('script[type="application/ld+json"]')]
          .flatMap((s) => [JSON.parse(s.textContent || 'null')].flat())
          .find((x) => x?.['@type'] === 'BreadcrumbList')
          ?.itemListElement.map((i) => i.name),
      );
      assert(crumbs?.[0] === 'Home' && crumbs[1] === 'Experiences', `breadcrumbs ${crumbs}`);
      await text(page, 'Visite guidée'); // the option title, as the server names it (never translated)

      // Second open day of the strip, 15:00, four adults and a child.
      const days = page.locator('[aria-label="Date"] button:not([disabled])');
      await days.nth(1).waitFor();
      const dayLabel = await days.nth(1).getAttribute('aria-label');
      assert(EN_DAY_LABEL.test(dayLabel), `day label: ${dayLabel}`);
      const weekdays = await page.locator('[aria-label="Date"] button small').allTextContents();
      assert(weekdays.length === 5 && weekdays.every((w) => WEEKDAY.test(w)), `weekdays: ${weekdays}`);
      await days.nth(1).click();
      await page.getByRole('group', { name: 'Departure time' }).getByRole('button', { name: '15:00' }).click();
      await page.waitForURL(/time=15%3A00/);
      for (const want of [3, 4]) {
        await page.getByRole('button', { name: 'Add: Adults' }).click();
        await page.waitForURL(new RegExp(`adults=${want}`));
      }
      await page.getByRole('button', { name: 'Add: Children' }).click();
      await page.waitForURL(/children=1/);
      await text(page, '300 MAD / person');
      await text(page, '150 MAD / child');
      await text(page, 'Book · 1,350 MAD');
      await noHorizontalScroll(page, 'detail');
      await snap(page, 'http', 'detail');
      await visibleButton(page, /^Book ·/).click();

      // Guest → toast → sign-in → back to the checkout with the same selection.
      await text(page, 'You need an account to book an experience.');
      await page.waitForURL(/\/authentication\/login/);
      await page.getByRole('button', { name: 'Sign in with email and password' }).click();
      await page.getByLabel('Email *', { exact: true }).fill(who.email);
      await page.getByLabel('Password *', { exact: true }).fill(who.password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.waitForURL(/\/activities\/checkout\//, { timeout: 15_000 });
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      const coHead = await head(page);
      assert(coHead.title === 'Experience booking · Cardnd' && coHead.robots === 'noindex, nofollow', `checkout head ${JSON.stringify(coHead)}`);
      await page.getByText(new RegExp(`^${EN_DAY} · 15:00$`)).first().waitFor();
      await page.getByText(/^4 adults · 1 child$/).first().waitFor();

      // Free entry: blocked, refused (the provider's note as written), asked again, approved.
      await check(page, /Request free entry/);
      await text(page, 'Payment opens once the provider has accepted your free-entry request.');
      assert(await payEn(page).isDisabled(), 'payment blocked while the free entry is requested');
      await page.getByRole('button', { name: 'Send the request' }).click();
      await text(page, 'Enter the reference of the proof.');
      await page.getByLabel(/Reference of the proof/).fill('Residence certificate no. 7');
      await page.getByRole('button', { name: 'Send the request' }).click();
      await text(page, 'Request sent, waiting for the provider.');
      await snap(page, 'http', 'checkout-free-pending');
      const first = await requestId(page);
      fixtures(`--reject=${first}`);
      await page.getByRole('button', { name: 'Refresh' }).click();
      await text(page, 'Request declined.');
      await text(page, 'Justificatif illisible (test)');
      await snap(page, 'http', 'checkout-free-declined');
      await page.getByRole('button', { name: 'New request' }).click();
      await page.getByLabel(/Reference of the proof/).fill('Residence certificate no. 8');
      await page.getByRole('button', { name: 'Send the request' }).click();
      await text(page, 'Request sent, waiting for the provider.');
      const second = await requestId(page);
      assert(second && second !== first, `a new request (${first} → ${second})`);
      fixtures(`--approve=${second}`);
      await page.getByRole('button', { name: 'Refresh' }).click();
      await text(page, 'Free entry granted.');
      await text(page, 'Pay 1,200 MAD');

      // Ages (adult companion), waiver, terms; a missing age is refused in English.
      const ages = page.getByLabel('Age *');
      assert((await ages.count()) === 5, `five ages, got ${await ages.count()}`);
      await text(page, 'Participant 5 · child');
      await check(page, /liability waiver/);
      await check(page, /Terms and conditions/);
      await payEn(page).click();
      await text(page, 'Age in years (0 to 120).');
      assert(net.creates === 0, 'nothing created with missing ages');
      for (const [i, age] of ['41', '39', '35', '33', '9'].entries()) await ages.nth(i).fill(age);
      await noHorizontalScroll(page, 'checkout');
      await snap(page, 'http', 'checkout');
      await payEn(page).click();
      await dialog(page).getByText('Carte de test (Stripe simulé)').waitFor();
      await dialog(page).getByRole('button', { name: /^Pre-authorise 1,200 MAD/ }).click();
      await page.waitForURL(/\/activities\/booking-success\//, { timeout: 15_000 });
      assert(net.creates === 1 && net.finalizes === 1, `one reservation, finalised once (${net.creates}, ${net.finalizes})`);
      await text(page, 'Confirmation in progress');
      await text(page, 'Your card is pre-authorised. The provider is confirming your booking');
      await page.getByRole('heading', { name: /^You’re booked/ }).waitFor();
      await text(page, 'EXPERIENCE VOUCHER');
      await text(page, 'Total pre-authorised');
      await page.getByText(new RegExp(`^${EN_DAY} · 15:00$`)).first().waitFor();
      await page.waitForTimeout(300);
      const doneHead = await head(page);
      assert(doneHead.title === 'Experience booked · Cardnd' && doneHead.robots === 'noindex, nofollow', `success head ${JSON.stringify(doneHead)}`);
      await snap(page, 'http', 'success-pending');
      bookedId = net.ids[0];
    },
    en,
  );

  await flow(
    'http',
    'provider confirms → voucher QR, PIN, PDF, tickets resend',
    async (page) => {
      assert(bookedId, 'previous English flow booked');
      fixtures(`--confirm=${bookedId}`, '--tickets');
      await signInEn(page, app, who);
      await page.goto(`${app}/activities/booking-success/${bookedId}`);
      await text(page, 'Payment complete');
      await text(page, `Your voucher has been sent to ${who.email}. Show it to your guide on the day.`);
      await text(page, 'Total paid');
      assert(await page.getByRole('img', { name: /^QR code of booking CRD-EX-/ }).count(), 'QR code (English title)');
      const pin = await page.locator('span', { hasText: /^PIN code$/ }).locator('xpath=following-sibling::b').first().textContent();
      assert(/^\d{6}$/.test(pin.trim()), `PIN ${pin}`);
      await page.getByRole('button', { name: 'Add to calendar' }).waitFor();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Download the voucher (PDF)' }).click();
      assert(/\.pdf$/.test((await download).suggestedFilename()), 'voucher PDF');
      await text(page, 'Your entry tickets are ready.');
      await text(page, 'Confirmed time: 15:00.');
      await text(page, 'Billet d’entrée (test)'); // the provider's document title, as written
      await page.getByRole('button', { name: 'Resend the tickets by email' }).click();
      // No mail transport locally: 502 after recording the attempt, then 429 within the minute.
      await text(page, /Tickets resent by email|Cannot send for now/);
      await page.getByRole('button', { name: 'Resend the tickets by email' }).click();
      await text(page, 'Wait a minute before sending them again.');
      await snap(page, 'http', 'success-confirmed');
    },
    en,
  );

  await flow(
    'http',
    'mobile: old checkout link → hotel pickup + questions (errors) → paid',
    async (page, net) => {
      await signInEn(page, app, who);
      await page.goto(`${app}/activities/checkout/${fx.activityId}?date=${day(42)}&time=09:00&pax=2&opt=${fx.options.pickup}`);
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      await text(page, 'Avec prise en charge');
      await page.getByText(/^2 adults$/).first().waitFor();
      await text(page, 'Pickup at your hotel or riad');
      await text(page, 'Questions from the provider');
      await text(page, 'Minimum age 6.');
      await page.getByText(new RegExp(`^2 people · ${EN_DAY} · 09:00$`)).waitFor();
      await check(page, /liability waiver/);
      await check(page, /Terms and conditions/);
      await page.getByLabel('Age *').nth(0).fill('45');
      await page.getByLabel('Age *').nth(1).fill('4');
      await payMobile(page).click();
      await text(page, 'Choose your pickup point.');
      await text(page, 'An answer is required.');
      await text(page, 'Minimum age: 6.');
      assert(net.creates === 0, 'nothing created without a pickup, the answers and the ages');
      await noHorizontalScroll(page, 'checkout');
      await snap(page, 'http', 'checkout-pickup-errors');
      await page.getByLabel('Age *').nth(1).fill('44');
      await page.getByRole('radio', { name: /Diabat/ }).click();
      await text(page, 'Diabat · hôtels de la plage · 50 MAD surcharge.');
      await page.getByLabel('Régime alimentaire *').selectOption('Végétarien');
      await text(page, '650 MAD');
      await snap(page, 'http', 'checkout-pickup');
      await payMobile(page).click();
      await dialog(page).getByRole('button', { name: /^Pre-authorise 650 MAD/ }).click();
      await page.waitForURL(/\/activities\/booking-success\//, { timeout: 15_000 });
      assert(net.creates === 1, `one reservation, got ${net.creates}`);
      await text(page, 'Confirmation in progress');
      await text(page, 'Booking confirmed'); // mobile top bar
      await noHorizontalScroll(page, 'success');
      await snap(page, 'http', 'success-pending');
    },
    { ...en, viewport: { width: 390, height: 844 } },
  );

  await flow(
    'http',
    'quad: radius pickup from a Maps link, drivers and passengers, driver age',
    async (page, net) => {
      await signInEn(page, app, who);
      await page.goto(`${app}/activities/checkout/${fx.activityId}?date=${day(43)}&time=16:00&pack=${fx.options.quad}&adults=3&children=0`);
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      await text(page, 'Quad en duo');
      await page.getByText(/^3 adults$/).first().waitFor();
      await text(page, '2 people per vehicle · minimum age 16');
      await text(page, 'Participant 1 · adult · driver');
      await text(page, 'Participant 3 · adult · passenger');
      await page.getByLabel('Or a Google Maps link to the hotel').fill('https://maps.app.goo.gl/AbCdEf');
      await text(page, 'This link contains no location: open the place in Google Maps, then copy the link.');
      await page.getByLabel('Your hotel or riad address').fill('Riad Mogador');
      await page.getByLabel('Or a Google Maps link to the hotel').fill('https://maps.google.com/?q=31.5125,-9.77');
      await text(page, /Address covered\.|surcharge\.|will confirm the pickup/);
      const ages = page.getByLabel('Age *');
      for (const [i, age] of ['15', '30', '12'].entries()) await ages.nth(i).fill(age);
      await check(page, /liability waiver/);
      await check(page, /Terms and conditions/);
      await payEn(page).click();
      await text(page, 'Driver: minimum age 16.');
      assert(net.creates === 0, 'nothing created with an under-age driver');
      await noHorizontalScroll(page, 'quad checkout');
      await snap(page, 'http', 'checkout-quad');
    },
    en,
  );

  await flow(
    'http',
    'reference option, group price, clients’ rating and the rail',
    async (page) => {
      const ref = fx.reference;
      await page.goto(`${app}/activities?city=Essaouira`);
      const rated = page.getByRole('link', { name: /^Balade à dos de dromadaire.*, from 400\sMAD \/ person, rated 4\.5 out of 5 \(2 reviews\)$/ });
      await rated.getByText('4.5 (2)').waitFor();
      await rated.click();
      await page.waitForURL(new RegExp(`/activities/essaouira/[^/]+/${ref.publicId}`));
      await page.getByRole('heading', { name: 'Choose your option' }).waitFor();
      const sunset = page.getByRole('radio', { name: /^Balade au coucher du soleil.*400\sMAD \/ person$/ });
      await sunset.waitFor();
      assert((await sunset.getAttribute('aria-checked')) === 'true', 'reference option selected');
      await page.getByRole('radio', { name: /^Balade courte.*Most popular.*150\sMAD \/ person$/ }).waitFor();
      await page.getByRole('radio', { name: /^Balade privée.*1,200\sMAD \/ group$/ }).waitFor();
      await text(page, 'Book · 800 MAD');
      await page.getByRole('img', { name: /^Travellers’ rating: 4\.5 out of 5$/ }).waitFor();
      await text(page, '2 reviews');
      const more = page.locator('section', { has: page.getByRole('heading', { name: 'More experiences in Essaouira.' }) });
      await more.getByText('Discover other experiences offered in the same city.').waitFor();
      await more.getByRole('link', { name: /^Médina d’Essaouira.*, from 300\sMAD \/ person$/ }).waitFor();
      await more.getByRole('link', { name: 'All experiences' }).waitFor();
      await noHorizontalScroll(page, 'reference detail');
      await snap(page, 'http', 'detail-reference');
    },
    en,
  );
}

async function mockFlowsEn(app) {
  const en = { lang: 'en' };

  await flow(
    'mock',
    'list → search sheet (plurals) → detail → checkout → demo card → success',
    async (page) => {
      await page.goto(`${app}/activities`);
      await page.getByRole('link', { name: /^Agafay.*, from 700 MAD \/ person$/ }).waitFor();
      assert((await head(page)).title === 'Experiences and excursions in Marrakech · Cardnd', 'list title');
      await text(page, 'up close.');
      await text(page, '8 experiences departing from Marrakech');
      await page.getByRole('button', { name: 'Search and filter' }).click();
      const sheet = dialog(page);
      await sheet.getByText('Where and when?').waitFor();
      await sheet.getByRole('button', { name: 'Show 8 experiences' }).waitFor();
      await snap(page, 'mock', 'search');
      await sheet.getByRole('button', { name: '< 1h' }).click();
      await sheet.getByRole('button', { name: 'Show 1 experience' }).click();
      await text(page, '1 experience departing from Marrakech');
      await text(page, 'Marrakech · Flexible dates');
      await text(page, 'All categories · < 1h');
      await snap(page, 'mock', 'list-filtered');
      await page.getByRole('button', { name: 'Clear the search' }).click();
      await text(page, '8 experiences departing from Marrakech');

      await page.goto(`${app}/activities/details/agafay`);
      await page.getByRole('heading', { name: 'Choose your option' }).waitFor();
      await text(page, '1,030 MAD / person');
      await text(page, 'Book · 2,060 MAD');
      await text(page, 'Departure 14:00');
      const more = page.locator('section', { has: page.getByRole('heading', { name: 'More experiences in Marrakech.' }) });
      await more.getByRole('link', { name: /, from [\d,]+ MAD \/ (person|vehicle)$/ }).first().waitFor();
      const weekdays = await page.locator('[aria-label="Date"] button small').allTextContents();
      assert(weekdays.every((w) => WEEKDAY.test(w)), `weekdays: ${weekdays}`);
      assert(EN_DAY_LABEL.test(await page.locator('[aria-label="Date"] button').first().getAttribute('aria-label')), 'day label');
      await page.getByRole('radio', { name: /Dromadaire et dîner-spectacle/ }).click();
      await page.waitForURL(/pack=agafay-p1/);
      await page.getByRole('button', { name: 'Remove: Adults' }).click();
      await page.waitForURL(/adults=1/);
      await text(page, 'Book · 700 MAD');
      await snap(page, 'mock', 'detail');
      await visibleButton(page, /^Book ·/).click();
      await page.waitForURL(/\/activities\/checkout\/agafay/);
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      await page.getByText(/^1 adult$/).first().waitFor();
      await text(page, 'Pay 700 MAD');
      await check(page, /Terms and conditions/);
      await snap(page, 'mock', 'checkout');
      await payEn(page).click();
      await dialog(page).getByText('Demo mode').waitFor();
      await dialog(page).getByRole('button', { name: /^Pre-authorise 700 MAD/ }).click();
      await page.waitForURL(/\/activities\/booking-success\//);
      await text(page, 'Payment complete');
      await text(page, 'Download the voucher (PDF)');
      await text(page, 'Total paid');
      await snap(page, 'mock', 'success');
    },
    en,
  );

  await flow(
    'mock',
    'free entry states and age rules (Majorelle, Merzouga)',
    async (page) => {
      await page.goto(`${app}/activities/checkout/majorelle?date=${day(30)}&pack=majorelle-p0&adults=1&children=1`);
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      await page.getByText(/^1 adult · 1 child$/).first().waitFor();
      await text(page, 'An adult aged 18 or over accompanies the group.');
      await check(page, /Request free entry/);
      await text(page, 'How many participants enter for free?');
      await page.getByLabel(/Reference of the proof/).fill('Resident card');
      await page.getByRole('button', { name: 'Send the request' }).click();
      await text(page, 'Request sent, waiting for the provider.');
      assert(await payEn(page).isDisabled(), 'blocked while pending');
      await page.waitForTimeout(3200);
      await page.getByRole('button', { name: 'Refresh' }).click();
      await text(page, 'Free entry granted.');
      await snap(page, 'mock', 'checkout-free-granted');

      await page.goto(`${app}/activities/checkout/merzouga?date=${day(30)}&pack=merzouga-p0&adults=2`);
      await text(page, 'Minimum age 6.');
      await page.getByLabel('Age *').nth(0).fill('40');
      await page.getByLabel('Age *').nth(1).fill('3');
      await check(page, /Terms and conditions/);
      await payEn(page).click();
      await text(page, 'Minimum age: 6.');
      await snap(page, 'mock', 'checkout-ages');
    },
    en,
  );

  await flow(
    'mock',
    'mobile: list, search sheet, detail sticky bar → checkout sticky bar → success',
    async (page) => {
      await page.goto(`${app}/activities`);
      await text(page, '8 experiences departing from Marrakech');
      await noHorizontalScroll(page, 'list');
      await snap(page, 'mock', 'list');
      await page.getByRole('button', { name: 'Search for an experience' }).click();
      await dialog(page).getByText('Where and when?').waitFor();
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT, 'mock-en-search-mobile.png') });
      await page.keyboard.press('Escape');
      await page.goto(`${app}/activities/details/agafay`);
      await page.getByText(new RegExp(`^2 people · ${EN_DAY}$`)).waitFor();
      await noHorizontalScroll(page, 'detail');
      await snap(page, 'mock', 'detail');
      await visibleButton(page, /^Book$/).click();
      await page.waitForURL(/\/activities\/checkout\/agafay/);
      await page.getByRole('heading', { name: 'Your experience' }).waitFor();
      await page.getByText(new RegExp(`^2 people · ${EN_DAY}( · \\d\\d:\\d\\d)?$`)).waitFor();
      await check(page, /Terms and conditions/);
      await noHorizontalScroll(page, 'checkout');
      await snap(page, 'mock', 'checkout');
      await payMobile(page).click();
      await dialog(page).getByRole('button', { name: /^Pre-authorise/ }).click();
      await page.waitForURL(/\/activities\/booking-success\//);
      await text(page, 'Payment complete');
      await text(page, 'Booking confirmed');
      await noHorizontalScroll(page, 'success');
      await snap(page, 'mock', 'success');
    },
    { ...en, viewport: { width: 390, height: 844 } },
  );

  await flow(
    'mock',
    'switching the language on the detail page re-renders labels, dates and prices',
    async (page) => {
      await page.goto(`${app}/activities/details/agafay`);
      await text(page, 'Choisissez votre formule');
      await page.getByText(/^Réserver · 2\s060\sMAD$/).first().waitFor();
      const frDay = await page.locator('[aria-label="Date"] button').first().getAttribute('aria-label');
      assert(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2} \S+, (complet|disponible|dernières places)$/.test(frDay), `fr day: ${frDay}`);
      await pickLanguage(page, 'English');
      await page.getByRole('heading', { name: 'Choose your option' }).waitFor();
      await text(page, 'Book · 2,060 MAD');
      const enDay = await page.locator('[aria-label="Date"] button').first().getAttribute('aria-label');
      assert(EN_DAY_LABEL.test(enDay), `en day: ${enDay}`);
      assert(page.url().includes('/activities/details/agafay'), 'same URL in both languages');
      await pickLanguage(page, 'Français');
      await text(page, 'Choisissez votre formule');
      await page.getByText(/^Réserver · 2\s060\sMAD$/).first().waitFor();
    },
    { ...en, store: false },
  );
}

/* ── mock mode ──────────────────────────────────────────────────────────── */
async function mockFlows(app) {
  await flow('mock', 'list → detail → checkout → demo card step (close, reopen) → success', async (page) => {
    await page.goto(`${app}/activities`);
    await page.getByRole('link', { name: /Agafay.*dès/ }).waitFor();
    const listHead = await head(page);
    assert(listHead.canonical === 'https://cardnd.com/activities', 'list canonical');
    await page.getByRole('link', { name: /Agafay.*dès/ }).click();
    await page.waitForURL(/\/activities\/details\/agafay/);
    await text(page, 'Choisissez votre formule');
    // API-ACT-16 on the demo data: the city's other experiences (four at most, Agafay left out).
    const more = page.locator('section', { has: page.getByRole('heading', { name: 'Autres expériences à Marrakech.' }) });
    await more.getByRole('link', { name: /dès/ }).first().waitFor();
    const railCards = await more.getByRole('link', { name: /dès/ }).count();
    assert(railCards === 4 && (await more.getByRole('link', { name: /^Agafay/ }).count()) === 0, `rail: ${railCards} cards`);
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
    const s = await startServer('http', Number(process.env.HTTP_PORT) || 5195);
    servers.push(s);
    await httpFlows(s.url, fx);
    await httpFlowsEn(s.url, fx);
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', Number(process.env.MOCK_PORT) || 5196);
    servers.push(s);
    await mockFlows(s.url);
    await mockFlowsEn(s.url);
  }
} finally {
  await browser.close();
  for (const s of servers) s.child.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
