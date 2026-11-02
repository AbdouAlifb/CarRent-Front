#!/usr/bin/env node
/**
 * Browser flows of the money path (P1 reserve flow, P3 checkout, P4 card step), in Chromium:
 *
 *   http mode — a Vite dev server with VITE_DATA_SOURCE=http on the LOCAL backend (scripts/local-backend):
 *     guest → vehicle → Réserver → time confirm → sign-in sheet → checkout → coupon → Pré-autoriser → card → confirmation;
 *     declined card then success; close and pay again (one reservation, leave guard); zero fee; cart resume link;
 *     alternatives sheet (taken model); Stripe.js unreachable.
 *   mock mode — the same path on the demo data (demo card step), and the demo cart resume.
 *   English (P12) — the guest path in both modes with the language stored as English (`cardnd.lang`, as
 *     e2e/i18n-flows.mjs): English headings, sheets, dates («Fri 13 Nov»), amounts («1,196 MAD», «5,000 MAD»),
 *     coupon «−10%» and the confirmation; plus the alternatives sheet in http mode.
 *
 * Stripe is never reached: `https://js.stripe.com/v3` is answered with a minimal fake Stripe.js (elements(),
 * create('payment'), mount, confirmPayment → requires_capture or a card_error). The reservation is created
 * by the real backend; its 502 (dummy local Stripe key) is turned into a 201 carrying a fake client secret
 * (or `zeroFee`), and `/api/payments/finalize` and `resume-payment` are answered as Stripe would let them.
 *
 *   CHROMIUM_PATH=/opt/pw-browsers/chromium node e2e/payment-flows.mjs          # both modes
 *   MODES=mock node e2e/payment-flows.mjs                                         # one mode
 *   PAYMENT_PORTS=5312,5313 node e2e/payment-flows.mjs                            # other dev-server ports (http,mock)
 *   LANGS=en node e2e/payment-flows.mjs                                           # only the English flows (fr,en)
 *
 * Screenshots: e2e/.out/payment/<mode>-<flow>.png. Exit code 1 when a flow fails.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { format, parseISO } from 'date-fns';
import { enGB } from 'date-fns/locale';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/payment');
fs.mkdirSync(OUT, { recursive: true });
const API = (process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API))
  throw new Error('payment flows run against a local backend only');
const MODES = (process.env.MODES ?? 'http,mock').split(',');
const LANGS = (process.env.LANGS ?? 'fr,en').split(',');
const [HTTP_PORT, MOCK_PORT] = (process.env.PAYMENT_PORTS ?? '5180,5181').split(',').map(Number);
const CLIENT = { email: 'client@cardnd.test', password: 'Client12345' };
const CART_ID = '65a0c0de0000000000000003'; // seeded unpaid cart (Peugeot 208)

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
    startDate: day(120),
    returnDate: day(123),
    pickupTime: '10:00',
    returnTime: '10:00',
    ...over,
  }).toString();

/* ── Fake Stripe.js ─────────────────────────────────────────────────────── */
const FAKE_STRIPE = `
(function () {
  function Stripe(key) {
    var calls = (window.__stripeCalls = window.__stripeCalls || []);
    calls.push({ fn: 'Stripe', key: key });
    return {
      _registerWrapper: function () {},
      registerAppInfo: function () {},
      createToken: function () {}, createPaymentMethod: function () {}, confirmCardPayment: function () {},
      elements: function (options) {
        calls.push({ fn: 'elements', clientSecret: options && options.clientSecret });
        window.__stripeSecret = options && options.clientSecret;
        return {
          update: function () {}, fetchUpdates: function () { return Promise.resolve({}); },
          submit: function () { return Promise.resolve({}); }, getElement: function () { return null; },
          create: function (type) {
            calls.push({ fn: 'create', type: type });
            var handlers = {};
            return {
              mount: function (node) {
                var el = typeof node === 'string' ? document.querySelector(node) : node;
                el.innerHTML = '<div data-fake-stripe="' + type + '" style="padding:16px;border:1px solid #ccc;border-radius:12px">Carte de test (Stripe simulé)</div>';
                setTimeout(function () { (handlers.ready || []).forEach(function (f) { f({ elementType: type }); }); }, 30);
              },
              on: function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return this; },
              off: function (ev, fn) { handlers[ev] = (handlers[ev] || []).filter(function (f) { return f !== fn; }); return this; },
              update: function () {}, destroy: function () {}, unmount: function () {}, focus: function () {}, blur: function () {}, clear: function () {}, collapse: function () {},
            };
          },
        };
      },
      confirmPayment: function (opts) {
        calls.push({ fn: 'confirmPayment', redirect: opts && opts.redirect });
        var secret = window.__stripeSecret || '';
        var id = secret.split('_secret')[0];
        if (window.__stripeMode === 'decline')
          return Promise.resolve({ error: { type: 'card_error', code: 'card_declined', decline_code: 'generic_decline', message: 'Your card was declined.' } });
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
  // Own process group, so stopping it also stops vite (not only the npx wrapper) and the port is free again.
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    env,
    stdio: 'ignore',
    detached: true,
  });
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
      const r = await fetch(url);
      if (r.ok) return { url, child };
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
const createdIds = new Set();

/** English formats (Decision 94): «Fri 13 Nov», commas in thousands, MAD after the number. */
const enDay = (iso) => format(parseISO(iso), 'EEE d MMM', { locale: enGB });
/** The language stored by the picker (`cardnd.lang`), read before the first render (e2e/i18n-flows.mjs). */
const ENGLISH = () => localStorage.setItem('cardnd.lang', '"en"');

async function flow(mode, name, fn, { stripe = 'fake', guest = false, lang = 'fr' } = {}) {
  if (!LANGS.includes(lang)) return;
  const context = await browser.newContext({
    viewport: { width: 1360, height: 900 },
    locale: lang === 'en' ? 'en-GB' : 'fr-FR',
  });
  if (lang === 'en') await context.addInitScript(ENGLISH);
  const page = await context.newPage();
  const problems = [];
  const net = { creates: 0, finalizes: 0, resumes: 0, abandons: 0, eventIds: [] };
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Expected: the backend's 502 is rewritten, the browser may still log aborted Stripe loads.
    if (/status of (502|503)|js\.stripe\.com|ERR_FAILED|net::/.test(t)) return;
    // A refused coupon answers 404 (shown in French in the page).
    if (/status of 404/.test(t) && /\/api\/coupons\/check/.test(m.location().url)) return;
    problems.push(`console: ${t}`);
  });
  if (stripe === 'fake') {
    await page.route('https://js.stripe.com/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: FAKE_STRIPE }),
    );
  } else {
    await page.route('https://js.stripe.com/**', (route) => route.abort('internetdisconnected'));
  }
  if (mode === 'http') {
    // The real create; the dummy Stripe key makes it 502 after writing the reservation: answer what Stripe would.
    await page.route('**/api/reservations', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      net.creates += 1;
      net.eventIds.push(route.request().headers()['x-meta-event-id']);
      const res = await route.fetch();
      const body = await res.json().catch(() => null);
      if (res.status() !== 502 || !body?.data?._id) return route.fulfill({ response: res });
      const id = body.data._id;
      createdIds.add(id);
      const zero = page.__zeroFee === true;
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: body.data,
          payment: zero
            ? { clientSecret: null, paymentIntentId: null, zeroFee: true, amount: 0, currency: 'mad' }
            : {
                clientSecret: `pi_e2e_${id}_secret_x`,
                paymentIntentId: `pi_e2e_${id}`,
                zeroFee: false,
                amount: body.data.totalPrice,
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
    await page.route('**/api/reservations/*/resume-payment', async (route) => {
      net.resumes += 1;
      const id = new URL(route.request().url()).pathname.split('/')[3];
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          clientSecret: `pi_e2e_${id}_secret_x`,
          paymentIntentId: `pi_e2e_${id}`,
          zeroFee: false,
          amount: 690,
          currency: 'mad',
        }),
      });
    });
    page.on('request', (r) => {
      if (/abandon-payment/.test(r.url())) net.abandons += 1;
    });
  }
  const started = Date.now();
  const label = `${mode}${lang === 'en' ? ' · en' : ''} · ${name}`;
  try {
    await fn(page, net);
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ name: label, ok: true });
    console.log(`✓ ${label} (${Date.now() - started} ms)`);
  } catch (e) {
    results.push({ name: label, ok: false, error: String(e.message ?? e) });
    console.log(
      `✗ ${label}\n   ${String(e.message ?? e)
        .split('\n')
        .join('\n   ')}`,
    );
  } finally {
    await page
      .screenshot({
        path: path.join(
          OUT,
          `${mode}${lang === 'en' ? '-en' : ''}-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`,
        ),
      })
      .catch(() => {});
    await context.close();
  }
  void guest;
}

const text = (page, t, timeout = 15_000) =>
  page.getByText(t, { exact: false }).first().waitFor({ state: 'visible', timeout });
const dialog = (page) => page.getByRole('dialog').last();
function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function signInPage(page, app) {
  await page.goto(`${app}/authentication/login?step=email`);
  await page.getByLabel('E-mail *', { exact: true }).fill(CLIENT.email);
  await page.getByLabel('Mot de passe *', { exact: true }).fill(CLIENT.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

async function acceptTerms(page) {
  const terms = page.getByRole('checkbox', { name: /J'ai lu et j'accepte/ });
  await terms.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  if (!(await terms.isChecked())) await terms.check({ force: true });
}

async function preAuthorise(page, label = 'Pré-autoriser') {
  await page.locator('form button[type=submit]:visible', { hasText: label }).first().click();
}

/**
 * No French amount (narrow no-break space thousands) and no French day left on the page. `days: false` in mock
 * mode, where the demo data (refund tiers) stays French by design (Decision 96).
 */
async function assertNoFrenchFormats(page, where, { days = true } = {}) {
  const body = await page.locator('body').innerText();
  const FR_MONEY = /\d\u202f\d{3}\s?MAD/;
  const FR_DAY = /\b(lun|mar|mer|jeu|ven|sam|dim)\. \d{1,2} (janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)\./;
  const fr = FR_MONEY.exec(body) ?? (days ? FR_DAY.exec(body) : null);
  assert(!fr, `${where}: French format «${fr?.[0]}» in the English interface`);
  assert((await page.evaluate(() => document.documentElement.lang)) === 'en', `${where}: <html lang> is not en`);
}

/* ── http mode ──────────────────────────────────────────────────────────── */
async function httpFlows(app, carIds) {
  await flow(
    'http',
    'guest → time confirm → sign-in sheet → checkout → coupon → card → confirmation',
    async (page, net) => {
      await page.goto(`${app}/listings/listing-details/${carIds.clio}?${qs()}`);
      await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
      await page
        .getByRole('button', { name: /^Réserver/ })
        .first()
        .click();
      const sheet = dialog(page);
      await sheet.getByText('Confirmez vos horaires').waitFor();
      await sheet.getByText('3 jours').first().waitFor();
      await sheet.getByLabel('Heure de retour').selectOption('12:30');
      await sheet.getByText('+1 jour').waitFor();
      await sheet.getByText(/une journée supplémentaire est comptée/).waitFor();
      await sheet.getByLabel('Heure de retour').selectOption('10:00');
      await sheet.getByRole('button', { name: /Continuer/ }).click();
      const signIn = dialog(page);
      await signIn.getByText('Connectez-vous pour réserver').waitFor();
      await signIn.getByRole('button', { name: /Continuer avec Google/ }).waitFor();
      await signIn.getByLabel('E-mail', { exact: true }).fill(CLIENT.email);
      await signIn.getByLabel('Mot de passe', { exact: true }).fill(CLIENT.password);
      await signIn.getByRole('button', { name: 'Se connecter et continuer' }).click();
      await page.waitForURL(/booking-detail/);
      assert(page.url().includes(`returnDate=${day(123)}`), 'the search was not kept through sign-in');
      await text(page, 'Plus que quelques');
      await text(page, 'Client Test');
      await page.getByRole('button', { name: 'Ajouter un code promo' }).click();
      await page.getByLabel('Code promo', { exact: true }).fill('nope2026');
      await page.getByRole('button', { name: 'Appliquer' }).click();
      await text(page, 'Code promo invalide ou expiré.');
      await page.getByLabel('Code promo', { exact: true }).fill('bienvenue10');
      await page.getByRole('button', { name: 'Appliquer' }).click();
      await text(page, 'BIENVENUE10 · Bienvenue · −10');
      await acceptTerms(page);
      await preAuthorise(page);
      const card = dialog(page);
      await card.getByText('Pré-autorisez votre carte').waitFor();
      await card.locator('[data-fake-stripe="payment"]').waitFor();
      await card.getByRole('button', { name: /Pré-autoriser/ }).click();
      await page.waitForURL(/booking-success\?id=/, { timeout: 20_000 });
      await text(page, 'Demande reçue');
      assert(net.creates === 1 && net.finalizes === 1, `creates ${net.creates}, finalizes ${net.finalizes}`);
      assert(/^ev_/.test(net.eventIds[0] ?? ''), 'no X-Meta-Event-Id header on the reservation');
      const calls = await page.evaluate(() => window.__stripeCalls ?? []);
      assert(
        calls.some((c) => c.fn === 'Stripe' && c.key === 'pk_test_local_disabled'),
        'Stripe not loaded with the server key',
      );
      assert(
        calls.some((c) => c.fn === 'confirmPayment' && c.redirect === 'if_required'),
        'confirmPayment not called',
      );
    },
  );

  await flow('http', 'declined card, then accepted', async (page, net) => {
    await signInPage(page, app);
    await page.goto(`${app}/pages/booking-detail/${carIds.clio}?${qs({ startDate: day(130), returnDate: day(132) })}`);
    await text(page, 'Plus que quelques');
    await acceptTerms(page);
    await page.evaluate(() => {
      window.__stripeMode = 'decline';
    });
    await preAuthorise(page);
    const card = dialog(page);
    await card.locator('[data-fake-stripe="payment"]').waitFor();
    await card.getByRole('button', { name: /Pré-autoriser/ }).click();
    await card.getByText('Votre carte a été refusée. Essayez une autre carte ou contactez votre banque.').waitFor();
    await page.evaluate(() => {
      window.__stripeMode = 'success';
    });
    await card.getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/booking-success\?id=/, { timeout: 20_000 });
    assert(net.creates === 1, `creates ${net.creates}`);
  });

  await flow('http', 'close the card step, leave guard, pay again: one reservation', async (page, net) => {
    await signInPage(page, app);
    await page.goto(`${app}/pages/booking-detail/${carIds.clio}?${qs({ startDate: day(140), returnDate: day(142) })}`);
    await text(page, 'Plus que quelques');
    await acceptTerms(page);
    await preAuthorise(page);
    let card = dialog(page);
    await card.locator('[data-fake-stripe="payment"]').waitFor();
    await card.getByRole('button', { name: 'Fermer' }).first().click();
    await page.getByText('Pré-autorisez votre carte').waitFor({ state: 'detached' });
    // Leaving with an unpaid reservation asks first.
    await page.getByRole('button', { name: 'Modifier' }).first().click();
    const guard = dialog(page);
    await guard.getByText('Quitter sans payer ?').waitFor();
    await guard.getByRole('button', { name: 'Rester' }).click();
    assert(page.url().includes('booking-detail'), 'the guard did not keep the page');
    await preAuthorise(page);
    card = dialog(page);
    await card.locator('[data-fake-stripe="payment"]').waitFor();
    const secrets = (await page.evaluate(() => window.__stripeCalls ?? []))
      .filter((c) => c.fn === 'elements')
      .map((c) => c.clientSecret);
    // (React StrictMode mounts Elements twice in dev: count distinct secrets.)
    assert(secrets.length >= 2 && new Set(secrets).size === 1, `the payment was not reused: ${secrets.join(', ')}`);
    assert(net.creates === 1, `a second reservation was created (${net.creates})`);
    await card.getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/booking-success\?id=/, { timeout: 20_000 });
    assert(net.creates === 1 && net.abandons === 0, `creates ${net.creates}, abandons ${net.abandons}`);
  });

  await flow('http', 'zero fee: straight to the confirmation', async (page, net) => {
    page.__zeroFee = true;
    await signInPage(page, app);
    await page.goto(`${app}/pages/booking-detail/${carIds.clio}?${qs({ startDate: day(150), returnDate: day(152) })}`);
    await text(page, 'Plus que quelques');
    await acceptTerms(page);
    await preAuthorise(page);
    await page.waitForURL(/booking-success\?id=/, { timeout: 20_000 });
    await text(page, 'Demande reçue');
    assert(net.creates === 1 && net.finalizes === 0, `creates ${net.creates}, finalizes ${net.finalizes}`);
    assert((await page.evaluate(() => (window.__stripeCalls ?? []).length)) === 0, 'Stripe loaded for a zero fee');
  });

  await flow('http', 'cart resume link opens the card step', async (page, net) => {
    await signInPage(page, app);
    await page.goto(`${app}/pages/booking-detail/${carIds.p208}?resume=${CART_ID}`);
    await text(page, 'Finalisez votre');
    const card = dialog(page);
    await card.locator('[data-fake-stripe="payment"]').waitFor();
    assert(net.resumes === 1, `resume-payment calls: ${net.resumes}`);
    await card.getByRole('button', { name: /Pré-autoriser 690/ }).click();
    await page.waitForURL(new RegExp(`booking-success\\?id=${CART_ID}`), { timeout: 20_000 });
    assert(net.creates === 0, 'the resume created a reservation');
  });

  await flow('http', 'taken model → alternatives sheet', async (page) => {
    // The seeded confirmed Tucson trip (day 40 → 44) takes the only unit.
    await page.goto(
      `${app}/listings/listing-details/${carIds.tucson}?${qs({ startDate: day(40), returnDate: day(44), pickupTime: '09:00', returnTime: '09:00' })}`,
    );
    await page.getByRole('heading', { level: 1, name: /Hyundai Tucson/ }).waitFor();
    await page
      .getByRole('button', { name: /^Réserver/ })
      .first()
      .click();
    await dialog(page)
      .getByRole('button', { name: /Continuer/ })
      .click();
    const alt = dialog(page);
    await alt.getByText('Ce modèle est déjà réservé').waitFor();
    await alt
      .getByRole('button', { name: /^Voir / })
      .first()
      .waitFor();
    await alt.getByRole('link', { name: /Tous les véhicules à Marrakech/ }).waitFor();
  });

  await flow(
    'http',
    'Stripe.js unreachable → paiement indisponible',
    async (page) => {
      await signInPage(page, app);
      await page.goto(
        `${app}/pages/booking-detail/${carIds.clio}?${qs({ startDate: day(160), returnDate: day(162) })}`,
      );
      await text(page, 'Plus que quelques');
      await acceptTerms(page);
      await preAuthorise(page);
      await dialog(page)
        .getByText(/paiement indisponible/)
        .waitFor({ timeout: 25_000 });
    },
    { stripe: 'down' },
  );

  /* English (P12): the same guest path, read in English. */
  await flow(
    'http',
    'guest → time confirm → sign-in sheet → checkout → coupon → card → confirmation',
    async (page, net) => {
      const start = day(170);
      const end = day(173);
      await page.goto(`${app}/listings/listing-details/${carIds.clio}?${qs({ startDate: start, returnDate: end })}`);
      await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
      await text(page, 'What this rental includes');
      // Booking card: English dates and amounts.
      const card = page.locator('aside[aria-label="Booking"]');
      await card.getByText('Pickup', { exact: true }).first().waitFor();
      await card.getByText(enDay(start), { exact: true }).waitFor();
      await card.getByText(enDay(end), { exact: true }).waitFor();
      await card.getByText('5,000 MAD', { exact: true }).waitFor();
      await card.getByText('You won’t be charged yet').waitFor();
      await assertNoFrenchFormats(page, 'vehicle page');
      await page
        .getByRole('button', { name: /^Book$/ })
        .first()
        .click();
      const sheet = dialog(page);
      await sheet.getByText('Confirm your times').waitFor();
      await sheet.getByText('3 days').first().waitFor();
      await sheet.getByText(format(parseISO(start), 'EEEE d MMMM', { locale: enGB })).waitFor();
      await sheet.getByLabel('Return time').selectOption('12:30');
      await sheet.getByText('+1 day').waitFor();
      await sheet.getByText('Return from 12:00: an extra day is charged (2 h grace after the pickup time).').waitFor();
      await sheet.getByText('4 days').first().waitFor();
      await sheet.getByLabel('Return time').selectOption('10:00');
      await sheet.getByRole('button', { name: /Continue/ }).click();
      const signIn = dialog(page);
      await signIn.getByText('Sign in to book').waitFor();
      await signIn.getByText('Last step before payment').waitFor();
      await signIn.getByRole('button', { name: /Continue with Google/ }).waitFor();
      // English validation messages (zod, read in the current language).
      await signIn.getByRole('button', { name: 'Sign in and continue' }).click();
      await signIn.getByText('Enter your email.').waitFor();
      await signIn.getByLabel('Email', { exact: true }).fill(CLIENT.email);
      await signIn.getByLabel('Password', { exact: true }).fill(CLIENT.password);
      await signIn.getByRole('button', { name: 'Sign in and continue' }).click();
      await page.waitForURL(/booking-detail/);
      await page.getByRole('heading', { level: 1, name: 'Just a few more details.' }).waitFor();
      await text(page, 'Client Test');
      await text(page, 'Your trip');
      await text(page, 'Main driver');
      await page.getByRole('heading', { level: 2, name: 'Payment' }).waitFor();
      await text(page, `${enDay(start)} · 10:00`);
      await text(page, 'Deposit of 5,000 MAD handled by the agency at pickup');
      await page.getByRole('button', { name: 'Add a promo code' }).click();
      await page.getByLabel('Promo code', { exact: true }).fill('nope2026');
      await page.getByRole('button', { name: 'Apply' }).click();
      await text(page, 'Invalid or expired promo code.');
      await page.getByLabel('Promo code', { exact: true }).fill('bienvenue10');
      await page.getByRole('button', { name: 'Apply' }).click();
      await text(page, 'BIENVENUE10 · Bienvenue · −10%');
      await assertNoFrenchFormats(page, 'checkout');
      const terms = page.getByRole('checkbox', { name: /I have read and accept/ });
      await terms.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await terms.check({ force: true });
      const payLabel = await page
        .locator('form button[type=submit]:visible', { hasText: 'Pre-authorise' })
        .first()
        .innerText();
      assert(/^Pre-authorise \d{1,3}(,\d{3})*\sMAD$/.test(payLabel.trim()), `pay button reads «${payLabel}»`);
      await preAuthorise(page, 'Pre-authorise');
      const cardStep = dialog(page);
      await cardStep.getByText('Pre-authorise your card').waitFor();
      await cardStep.locator('[data-fake-stripe="payment"]').waitFor();
      await cardStep.getByRole('button', { name: /Pre-authorise/ }).click();
      await page.waitForURL(/booking-success\?id=/, { timeout: 20_000 });
      await page.getByRole('heading', { level: 1, name: /^Request received/ }).waitFor();
      await text(page, 'Card pre-authorised');
      await text(page, 'Booking voucher sent');
      await text(page, 'BOOKING VOUCHER');
      await text(page, 'Awaiting confirmation');
      await text(page, `${enDay(start)} · 10:00 · show the voucher at the agency`);
      await page.getByText('Duration', { exact: true }).waitFor();
      await page.getByText('3 days', { exact: true }).first().waitFor();
      await text(page, 'Deposit (card hold or cash)');
      await assertNoFrenchFormats(page, 'confirmation');
      assert(net.creates === 1 && net.finalizes === 1, `creates ${net.creates}, finalizes ${net.finalizes}`);
    },
    { lang: 'en' },
  );

  await flow(
    'http',
    'taken model → alternatives sheet',
    async (page) => {
      await page.goto(
        `${app}/listings/listing-details/${carIds.tucson}?${qs({ startDate: day(40), returnDate: day(44), pickupTime: '09:00', returnTime: '09:00' })}`,
      );
      await page.getByRole('heading', { level: 1, name: /Hyundai Tucson/ }).waitFor();
      await page
        .getByRole('button', { name: /^Book$/ })
        .first()
        .click();
      await dialog(page)
        .getByRole('button', { name: /Continue/ })
        .click();
      const alt = dialog(page);
      await alt.getByText('This model is already booked').waitFor();
      await alt.getByText(/is no longer available on your dates/).waitFor();
      await alt.getByRole('button', { name: 'Change dates' }).waitFor();
      await alt.getByRole('link', { name: /All vehicles in Marrakech/ }).waitFor();
    },
    { lang: 'en' },
  );
}

/* ── mock mode ──────────────────────────────────────────────────────────── */
async function mockFlows(app) {
  await flow('mock', 'guest → time confirm → sign-in sheet → checkout → demo card → confirmed', async (page) => {
    await page.goto(`${app}/listings/listing-details/clio?${qs({ startDate: day(30), returnDate: day(34) })}&as=guest`);
    await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
    await page
      .getByRole('button', { name: /^Réserver/ })
      .first()
      .click();
    await dialog(page)
      .getByRole('button', { name: /Continuer/ })
      .click();
    const signIn = dialog(page);
    await signIn.getByText('Connectez-vous pour réserver').waitFor();
    await signIn.getByLabel('E-mail', { exact: true }).fill('demo@cardnd.test');
    await signIn.getByLabel('Mot de passe', { exact: true }).fill('Demo12345');
    await signIn.getByRole('button', { name: 'Se connecter et continuer' }).click();
    await page.waitForURL(/booking-detail/);
    await page.getByRole('button', { name: 'Ajouter un code promo' }).click();
    await page.getByLabel('Code promo', { exact: true }).fill('BIENVENUE10');
    await page.getByRole('button', { name: 'Appliquer' }).click();
    await text(page, 'BIENVENUE10 · Bienvenue · −10');
    await acceptTerms(page);
    await preAuthorise(page);
    const card = dialog(page);
    await card.getByText('Mode démonstration').waitFor();
    await card.getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/booking-success\?id=/);
    await text(page, 'Demande reçue');
    await text(page, 'C’est confirmé', 20_000);
  });

  await flow('mock', 'demo cart resume', async (page) => {
    await page.goto(`${app}/pages/booking-detail/208?resume=c-208`);
    await text(page, 'Finalisez votre');
    const card = dialog(page);
    await card.getByText('Mode démonstration').waitFor();
    await card.getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/booking-success\?id=c-208/);
    await text(page, 'Demande reçue');
  });

  /* English (P12): the demo path; the demo prices are known, so the amounts are exact («1,196 MAD»). */
  await flow(
    'mock',
    'guest → time confirm → sign-in sheet → checkout → demo card → confirmed',
    async (page) => {
      const start = day(30);
      const end = day(34);
      await page.goto(`${app}/listings/listing-details/clio?${qs({ startDate: start, returnDate: end })}&as=guest`);
      await page.getByRole('heading', { level: 1, name: /Renault Clio/ }).waitFor();
      await text(page, `Results in Marrakech`);
      await page.getByText('299 MAD', { exact: true }).first().waitFor();
      await page
        .getByRole('button', { name: /^Book$/ })
        .first()
        .click();
      const sheet = dialog(page);
      await sheet.getByText('Confirm your times').waitFor();
      await sheet.getByText('Billed duration').waitFor();
      await sheet.getByText('4 days', { exact: true }).first().waitFor();
      await sheet.getByText('1,196 MAD', { exact: true }).waitFor();
      await sheet.getByRole('button', { name: /Continue/ }).click();
      const signIn = dialog(page);
      await signIn.getByText('Sign in to book').waitFor();
      await signIn.getByLabel('Email', { exact: true }).fill('demo@cardnd.test');
      await signIn.getByLabel('Password', { exact: true }).fill('Demo12345');
      await signIn.getByRole('button', { name: 'Sign in and continue' }).click();
      await page.waitForURL(/booking-detail/);
      await page.getByRole('heading', { level: 1, name: 'Just a few more details.' }).waitFor();
      await text(page, 'Today (pre-authorised)');
      await page.getByText('1,196 MAD', { exact: true }).first().waitFor();
      await page.getByRole('button', { name: 'Add a promo code' }).click();
      await page.getByLabel('Promo code', { exact: true }).fill('BIENVENUE10');
      await page.getByRole('button', { name: 'Apply' }).click();
      await text(page, 'BIENVENUE10 · Bienvenue · −10%');
      await assertNoFrenchFormats(page, 'checkout', { days: false });
      const terms = page.getByRole('checkbox', { name: /I have read and accept/ });
      await terms.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await terms.check({ force: true });
      await page.locator('form button[type=submit]:visible', { hasText: 'Pre-authorise 1,196 MAD' }).first().waitFor();
      await preAuthorise(page, 'Pre-authorise');
      const card = dialog(page);
      await card.getByText('Demo mode').waitFor();
      await card.getByRole('button', { name: /Pre-authorise/ }).click();
      await page.waitForURL(/booking-success\?id=/);
      await page.getByRole('heading', { level: 1, name: /^Request received/ }).waitFor();
      await text(page, '1,196 MAD held, not charged');
      await text(page, 'Pending');
      // The demo agency confirms a few seconds later: the page, the toast and the voucher follow.
      await page.getByRole('heading', { level: 1, name: /^It’s confirmed/ }).waitFor({ timeout: 20_000 });
      await text(page, 'An agency has confirmed: your voucher is ready.');
      await text(page, '1,196 MAD charged on confirmation');
      await text(page, 'Booking no.');
      await page.getByRole('button', { name: 'Show', exact: true }).click();
      await page.getByRole('button', { name: 'Hide', exact: true }).waitFor();
      await page.getByText('Charged on confirmation', { exact: true }).waitFor();
      await assertNoFrenchFormats(page, 'confirmation', { days: false });
    },
    { lang: 'en' },
  );
}

/* ── Run ────────────────────────────────────────────────────────────────── */
const servers = [];
try {
  if (MODES.includes('http')) {
    const cars = await (await fetch(`${API}/api/client/available-cars?city=Marrakech&limit=200`)).json();
    const id = (name) => cars.cars.find((c) => `${c.brand} ${c.subBrand}` === name)?._id;
    const carIds = { clio: id('Renault Clio'), tucson: id('Hyundai Tucson'), p208: id('Peugeot 208') };
    const s = await startServer('http', HTTP_PORT);
    servers.push(s);
    await httpFlows(s.url, carIds);
  }
  if (MODES.includes('mock')) {
    const s = await startServer('mock', MOCK_PORT);
    servers.push(s);
    await mockFlows(s.url);
  }
} finally {
  // Hide the reservations the flows created from the test client's history (they stay for the platform).
  if (createdIds.size) {
    const login = await fetch(`${API}/api/client/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CLIENT),
    }).then((r) => r.json());
    for (const rid of createdIds) {
      await fetch(`${API}/api/reservations/${rid}/abandon-payment`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${login.token}` },
      }).catch(() => {});
      await fetch(`${API}/api/reservations/${rid}/hide`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${login.token}` },
      }).catch(() => {});
    }
  }
  await browser.close();
  for (const s of servers) s.child.stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
