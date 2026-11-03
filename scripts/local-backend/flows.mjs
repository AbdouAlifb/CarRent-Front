#!/usr/bin/env node
/**
 * Drives the main flows of the app in a real browser against the LOCAL backend
 * (app started with `VITE_DATA_SOURCE=http npm run dev`, backend seeded with `npm run seed:local`).
 *
 *   APP_URL=http://localhost:5173 CHROMIUM_PATH=/opt/pw-browsers/chromium/chrome-linux/chrome \
 *     node scripts/local-backend/flows.mjs
 *
 * Each flow fails on: an assertion, a console error, a page error, or an unexpected HTTP error.
 * Screenshots: e2e/.out/flows/<flow>.png. Exit code 1 when a flow fails.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'e2e/.out/flows');
fs.mkdirSync(OUT, { recursive: true });
const APP = (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '');
if (/cardnd\.com/i.test(APP)) throw new Error('flows run against the local app only');
const CLIENT = { email: 'client@cardnd.test', password: 'Client12345' };

const day = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const searchQs = (over = {}) =>
  new URLSearchParams({
    city: 'Marrakech',
    type: 'car',
    startDate: day(30),
    returnDate: day(33),
    pickupTime: '10:00',
    returnTime: '10:00',
    ...over,
  }).toString();

/** HTTP errors a flow expects (the local Stripe stub refuses to start payments). */
const EXPECTED_HTTP = [
  { method: 'POST', path: '/api/reservations', status: 502 },
  { method: 'POST', path: '/api/client/activity-reservations', status: 502 },
];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR' });
const results = [];

/** `storage`: localStorage values set before every load, in a context of its own (e.g. English, EUR). */
async function flow(name, fn, { mobile = false, expectHttp = [], storage } = {}) {
  const ctx = storage ? await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR' }) : context;
  if (storage)
    await ctx.addInitScript((s) => {
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    }, storage);
  const page = await ctx.newPage();
  if (mobile) await page.setViewportSize({ width: 390, height: 844 });
  const problems = [];
  page.on('console', (m) => {
    // The browser also logs the expected HTTP errors (checked on the responses below).
    const expected = [...EXPECTED_HTTP, ...expectHttp].some((x) => m.text().includes(`status of ${x.status}`));
    if (m.type() === 'error' && !expected) problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (!url.pathname.startsWith('/api/') || r.status() < 400) return;
    const ok = [...EXPECTED_HTTP, ...expectHttp].some(
      (x) => x.method === r.request().method() && x.path === url.pathname && x.status === r.status(),
    );
    if (!ok) problems.push(`http: ${r.request().method()} ${url.pathname} → ${r.status()}`);
  });
  const started = Date.now();
  try {
    await fn(page);
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`✓ ${name} (${Date.now() - started} ms)`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message ?? e) });
    console.log(`✗ ${name}\n   ${String(e.message ?? e).split('\n').join('\n   ')}`);
  } finally {
    await page.screenshot({ path: path.join(OUT, `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`), fullPage: false }).catch(() => {});
    await page.close();
    if (storage) await ctx.close();
  }
}

const expectText = async (page, text, timeout = 15_000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
};

async function signIn(page) {
  await page.goto(`${APP}/authentication/login?step=email`);
  await page.getByLabel('E-mail *').fill(CLIENT.email);
  await page.getByLabel('Mot de passe *').fill(CLIENT.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

/* ── Flows ──────────────────────────────────────────────────────────────── */

await flow('home (guest): fleet, destinations, categories', async (page) => {
  await page.goto(`${APP}/`);
  await expectText(page, 'Disponibles maintenant · Marrakech');
  await expectText(page, 'Porsche Macan');
  await expectText(page, '14 véhicules');
  await expectText(page, 'RAK');
  await expectText(page, 'Économique');
});

await flow('results: cars then bikes', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${searchQs()}`);
  await expectText(page, '14 modèles');
  await expectText(page, 'Porsche Macan');
  await page.goto(`${APP}/listings/listing-grid?${searchQs({ type: 'moto' })}`);
  await expectText(page, '3 modèles');
  await expectText(page, 'Yamaha TMAX 560');
});

await flow('vehicle page (guest): estimate, agency, rules', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${searchQs()}`);
  await page.getByRole('button', { name: /^Voir Renault Clio/ }).click();
  await page.waitForURL(/listing-details/);
  await expectText(page, 'Estimation');
  await expectText(page, '897');
  // The model is booked, the agency is assigned when one confirms (diffusion).
  await expectText(page, 'Attribuée à la confirmation');
  await expectText(page, '200 km / jour');
  await expectText(page, 'Au-delà de 200 km par jour');
});

await flow('sign-in, then vehicle → checkout (signed in) → create (payment stub)', async (page) => {
  await signIn(page);
  // Days 120–123: clear of the e2e fixtures (account 50–72, payment 70 and 92, platform 90–93 from today).
  await page.goto(`${APP}/listings/listing-grid?${searchQs({ startDate: day(120), returnDate: day(123) })}`);
  await page.getByRole('button', { name: /^Voir Dacia Jogger/ }).click();
  await page.waitForURL(/listing-details/);
  await expectText(page, '1 209');
  if (await page.getByText('Estimation').count()) throw new Error('signed-in quote shown as an estimate');
  await page.getByRole('button', { name: /Réserver/ }).first().click();
  // P1: the time-confirm sheet, then the availability check.
  await page.getByRole('dialog').getByRole('button', { name: /Continuer/ }).click();
  await page.waitForURL(/booking-detail/);
  await expectText(page, 'Plus que quelques');
  await expectText(page, 'Pré-autoriser 1 209');
  // PR-09: the delivery card shows the quoted fee of the agency (Atlas: 150 MAD), not «Selon l’adresse».
  await expectText(page, '+150');
  if (await page.getByText('Selon l’adresse').count()) throw new Error('delivery fee not shown');
  await page.getByRole('checkbox', { name: /J'ai lu et j'accepte/ }).check({ force: true });
  await page.getByRole('button', { name: /Pré-autoriser 1/ }).first().click();
  await expectText(page, 'paiement en ligne n’a pas pu être initialisé', 30_000);
});

/* ── Results and pricing gaps: blackout (API-VEH-5), bike steps (PR-07), delivery fee (PR-09), EUR charge (PR-11) ── */

const ENGLISH = { 'cardnd.lang': '"en"' };
/** Inside the platform blackout of e2e/blackout-fixture.cjs (day +500 → +530). */
const blackoutQs = (over = {}) => searchQs({ startDate: day(505), returnDate: day(508), ...over });

await flow('results: platform blackout state', async (page) => {
  execFileSync('node', ['e2e/blackout-fixture.cjs'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  await page.goto(`${APP}/listings/listing-grid?${blackoutQs()}`);
  await expectText(page, 'Pas de réservation sur ces dates');
  await expectText(page, 'Cardnd ne prend pas de réservation sur cette période à Marrakech');
  if (await page.getByText('Aucun modèle ne correspond').count()) throw new Error('blackout shown as the generic empty state');
  await page.goto(`${APP}/listings/listing-grid?${blackoutQs({ type: 'moto' })}`);
  await expectText(page, 'Pas de réservation sur ces dates');
});

await flow('results: platform blackout state (English)', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${blackoutQs()}`);
  await expectText(page, 'No bookings on these dates');
  await expectText(page, 'Cardnd doesn’t take bookings for this period in Marrakech');
}, { storage: ENGLISH });

await flow('vehicle page (bike): price steps and long-stay meter', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${searchQs({ type: 'moto' })}`);
  await page.getByRole('button', { name: /^Voir Yamaha TMAX 560/ }).click();
  await page.waitForURL(/listing-details/);
  await expectText(page, 'Dès 2 jours : 805');
  // The seeded platform gives 10 % / 20 %: the meter shows (PR-04 hides it only at 0 / 0).
  await expectText(page, 'Remise longue durée');
});

await flow('vehicle page (bike): price steps (English)', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${searchQs({ type: 'moto' })}`);
  await page.getByRole('button', { name: /^View Yamaha TMAX 560/ }).click();
  await page.waitForURL(/listing-details/);
  await expectText(page, 'From 2 days: 805');
  await expectText(page, 'Long-stay discount');
}, { storage: ENGLISH });

await flow('checkout in English and EUR: delivery fee, charge in EUR', async (page) => {
  await page.goto(`${APP}/authentication/login?step=email`);
  await page.getByLabel('Email *').fill(CLIENT.email);
  await page.getByLabel('Password *').fill(CLIENT.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
  await page.goto(`${APP}/pages/booking-detail/${await carId('Dacia', 'Jogger')}?${searchQs()}`);
  // PR-11: the server quote asked in EUR gives the card charge, with cents (3 × 403 MAD at the local rate 0.092).
  await expectText(page, 'Pre-authorise €111.23');
  // PR-09: the quoted fee, shown in the chosen currency (150 MAD).
  await expectText(page, '+€14');
}, { storage: { ...ENGLISH, 'cardnd.currency': '"EUR"' } });

await flow('experiences → detail → checkout (payment stub)', async (page) => {
  await page.goto(`${APP}/activities`);
  await expectText(page, 'Agafay');
  await page.getByText(/Agafay/).first().click();
  // P6: the detail moves to its canonical public URL (/activities/:city/:slug/:publicId).
  await page.waitForURL(/activities\/(details|marrakech)\//);
  await expectText(page, 'Choisissez votre formule');
  await expectText(page, 'Réserver ·');
  await page.getByRole('button', { name: /Réserver ·/ }).first().click();
  await page.waitForURL(/activities\/checkout/);
  await expectText(page, 'Votre expérience');
  await page.getByRole('checkbox', { name: /accepte/ }).check({ force: true });
  await page.getByRole('button', { name: /Payer/ }).first().click();
  await expectText(page, 'paiement en ligne n’a pas pu être initialisé', 30_000);
});

await flow('trips: upcoming (voucher), finished (rating), to pay', async (page) => {
  await page.goto(`${APP}/user/reservationsHistory`);
  await expectText(page, 'Hyundai Tucson');
  await expectText(page, 'Bon de réservation · CDN-47391');
  await page.goto(`${APP}/user/reservationsHistory?tab=done`);
  await expectText(page, 'Dacia Duster');
  const star = page.getByRole('button', { name: '5 sur 5' }).first();
  if (await star.count()) {
    await star.click();
    await expectText(page, 'Merci pour votre avis');
  }
  await page.goto(`${APP}/user/reservationsHistory?tab=cart`);
  await expectText(page, 'Peugeot 208');
  await expectText(page, 'Paiement à finaliser');
});

await flow('favourites: toggle on a card, list, toggle off', async (page) => {
  await page.goto(`${APP}/listings/listing-grid?${searchQs()}`);
  await expectText(page, 'Fiat 500');
  await page.getByRole('button', { name: 'Ajouter Fiat 500 aux favoris' }).first().click();
  await page.getByRole('button', { name: 'Retirer Fiat 500 des favoris' }).first().waitFor();
  await page.goto(`${APP}/user/user-wishlist`);
  await expectText(page, 'Fiat 500');
  await page.getByRole('button', { name: 'Retirer Fiat 500 des favoris' }).first().click();
  await page.getByRole('button', { name: 'Retirer Fiat 500 des favoris' }).first().waitFor({ state: 'detached' });
});

await flow('profile: details, edit name and phone', async (page) => {
  await page.goto(`${APP}/user/user-profile/profile`);
  await expectText(page, 'Client Test');
  await page.getByRole('button', { name: /Informations personnelles/ }).first().click();
  await page.getByLabel('Téléphone').fill('06 12 34 56 78');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expectText(page, 'Informations enregistrées');
});

await flow('messages: agency thread, send', async (page) => {
  await page.goto(`${APP}/user/user-messages`);
  await expectText(page, 'Atlas Cars Marrakech');
  await expectText(page, 'Support Cardnd');
  await page.getByText('Atlas Cars Marrakech').first().click();
  const text = `Message de test ${Date.now()}`;
  await page.getByLabel('Votre message').fill(text);
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expectText(page, text);
});

await flow('sign-up of a new client, then sign-out state', async (page) => {
  await context.clearCookies();
  await page.goto(`${APP}/`);
  await page.evaluate(() => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('auth_client');
  });
  await page.goto(`${APP}/authentication/register`);
  await page.getByLabel('Nom complet *').fill('Nouveau Testeur');
  await page.getByLabel('E-mail *').fill(`testeur.${Date.now()}@example.com`);
  await page.getByLabel('Mot de passe *').fill('Motdepasse1');
  await page.getByRole('button', { name: /Créer/ }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
  const stored = await page.evaluate(() => localStorage.getItem('jwt_token'));
  if (!stored) throw new Error('no session after sign-up');
  await page.goto(`${APP}/user/user-profile/profile`);
  await expectText(page, 'Nouveau Testeur');
  // A new client has no support conversation yet: the first message creates it (INVENTORY Decision 65),
  // the bot greets and hands over to an agent.
  await page.goto(`${APP}/user/user-messages`);
  await page.getByText('Démarrer une conversation').first().click();
  await page.getByLabel('Votre message').fill('Bonjour, une question sur ma réservation.');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expectText(page, 'Bonjour, une question sur ma réservation.');
  await expectText(page, 'Un agent va prendre en charge');
});

await flow('agency page by name', async (page) => {
  await page.goto(`${APP}/pages/agency/${encodeURIComponent('Atlas Cars Marrakech')}`);
  await page.getByRole('heading', { name: 'Atlas Cars Marrakech' }).waitFor();
  await expectText(page, 'Partenaire depuis mai 2024');
  await expectText(page, '126 avis');
  await expectText(page, 'Renault Clio');
});

await flow('sign-in error, forgot password', async (page) => {
  await page.evaluate(() => localStorage.clear()).catch(() => {});
  await page.goto(`${APP}/authentication/login?step=email`);
  await page.evaluate(() => localStorage.clear());
  await page.getByLabel('E-mail *').fill(CLIENT.email);
  await page.getByLabel('Mot de passe *').fill('MauvaisMotDePasse1');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expectText(page, 'E-mail ou mot de passe incorrect.');
  await page.goto(`${APP}/authentication/forgot-password`);
  await page.getByLabel('E-mail *').fill(CLIENT.email);
  await page.getByRole('button', { name: 'Envoyer le code' }).click();
  await expectText(page, 'boîte mail');
}, { expectHttp: [{ method: 'POST', path: '/api/client/auth/login', status: 401 }] });

await flow('mobile: home and vehicle page', async (page) => {
  await page.goto(`${APP}/listings/listing-details/${await firstCarId()}?${searchQs()}`);
  await page.locator('button:visible', { hasText: 'Réserver' }).first().waitFor({ timeout: 15_000 });
  await expectText(page, 'Attribuée à la confirmation');
}, { mobile: true });

async function carId(brand, model) {
  const res = await fetch(`${APP}/api/client/available-cars?city=Marrakech&limit=50`);
  const car = (await res.json()).cars.find((c) => c.brand === brand && c.subBrand === model);
  if (!car) throw new Error(`no ${brand} ${model} in the local fleet`);
  return car._id;
}

async function firstCarId() {
  const res = await fetch(`${APP}/api/client/available-cars?city=Marrakech&limit=1`);
  return (await res.json()).cars[0]._id;
}

await browser.close();
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
