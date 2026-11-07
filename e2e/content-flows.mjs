#!/usr/bin/env node
/**
 * Browser flows of P14 (content port and contact form): the contact form in http mode against the LOCAL
 * backend (`POST /api/send-email`, legacy body) and in mock mode, the terms PDF and legacy anchors, the legal,
 * about and FAQ texts, and the support contacts (Decision 27) on the contact page, the vehicle confirmation,
 * the experience success page and the profile. Never targets api.cardnd.com.
 *
 *   VITE_DATA_SOURCE=http npx vite --port 5300 --strictPort
 *   VITE_DATA_SOURCE=mock npx vite --port 5301 --strictPort
 *   APP_URL=http://localhost:5300 MOCK_URL=http://localhost:5301 CHROMIUM_PATH=/opt/pw-browsers/chromium \
 *     node e2e/content-flows.mjs
 *
 * Each flow fails on an assertion, a console error, a page error or an unexpected HTTP error.
 * Screenshots: e2e/.out/content/<flow>.png. Exit code 1 when a flow fails.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/content');
fs.mkdirSync(OUT, { recursive: true });
const APP = (process.env.APP_URL ?? 'http://localhost:5300').replace(/\/$/, '');
const MOCK = (process.env.MOCK_URL ?? 'http://localhost:5301').replace(/\/$/, '');
for (const u of [APP, MOCK]) if (u && /cardnd\.com/i.test(u)) throw new Error('local only');
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;

const SUPPORT = {
  tel: 'tel:+212708282195',
  whatsapp: 'https://wa.me/212708282195',
  mail: 'mailto:contact@cardnd.com',
};
const PDF = '/assets/cardnd-politiques-client-b2c.pdf';

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];

/** Promotional layers stay away (same keys as the legacy site), so they never cover a flow. */
const QUIET = () => {
  try {
    localStorage.setItem('cardnd_payment_popup_count', '3');
    localStorage.setItem('appBannerDismissed', String(Date.now()));
    sessionStorage.setItem('marketing_modal_shown', '1');
  } catch {
    /* about:blank */
  }
};

async function flow(name, fn, { base = APP, expectHttp = [], viewport = { width: 1360, height: 900 }, mobile = false } = {}) {
  if (ONLY && !ONLY.test(name)) return;
  if (!base) {
    console.log(`- ${name} (skipped: no URL)`);
    return;
  }
  const context = await browser.newContext({
    viewport,
    locale: 'fr-FR',
    acceptDownloads: true,
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
  });
  await context.addInitScript(QUIET);
  const page = await context.newPage();
  const problems = [];
  const expected = (status, method, pathname) =>
    expectHttp.some((x) => x.status === status && (!x.method || x.method === method) && (!x.path || x.path === pathname));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const s = /status of (\d{3})/.exec(m.text())?.[1];
    if (s && expectHttp.some((x) => x.status === Number(s))) return;
    problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (!url.pathname.startsWith('/api/') || r.status() < 400) return;
    if (!expected(r.status(), r.request().method(), url.pathname))
      problems.push(`http: ${r.request().method()} ${url.pathname} → ${r.status()}`);
  });
  const started = Date.now();
  try {
    await fn(page, context);
    if (problems.length) throw new Error(problems.join('\n   '));
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`✓ ${name} (${Date.now() - started} ms)`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message ?? e) });
    console.log(`✗ ${name}\n   ${String(e.message ?? e).split('\n').join('\n   ')}`);
  } finally {
    const file = path.join(OUT, `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 80)}.png`);
    await page.screenshot({ path: file, fullPage: false }).catch(() => {});
    await context.close();
  }
}

const visible = (page, text, timeout = 15_000) =>
  page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};
const hrefs = (scope) => scope.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));

/** Phone, WhatsApp and e-mail links of the support inside `scope`. */
async function supportLinks(scope, where) {
  const all = await hrefs(scope);
  assert(all.includes(SUPPORT.tel), `${where}: tel link (${all.join(', ')})`);
  assert(
    all.some((h) => h === SUPPORT.whatsapp || h.startsWith(`${SUPPORT.whatsapp}?text=`)),
    `${where}: WhatsApp link (${all.join(', ')})`,
  );
  assert(all.includes(SUPPORT.mail), `${where}: mailto link (${all.join(', ')})`);
  assert(!all.some((h) => /212000000000|openlluna/.test(h)), `${where}: legacy placeholder contact`);
}

async function fillContact(page, { urgent = false, phone = '' } = {}) {
  const name = page.getByLabel('Nom *');
  await name.fill('Test P14 navigateur');
  await page.getByLabel('E-mail *').fill(`p14.flows.${Date.now()}@cardnd.test`);
  if (phone) await page.getByLabel('Téléphone').fill(phone);
  await page.getByLabel('Sujet *').selectOption('Problème de réservation');
  await page.getByLabel('Message *').fill('Message de test du formulaire de contact (flux navigateur P14).');
  if (urgent) await page.getByText('Ceci est un sujet urgent nécessitant une attention immédiate').click();
}

/* ── http: contact form on the local backend ─────────────────────────────── */

await flow('contact: the form posts the legacy body to /api/send-email (local backend)', async (page) => {
  await page.goto(`${APP}/contact-us`);
  await page.getByRole('heading', { level: 1, name: /Contactez/ }).waitFor();
  await supportLinks(page.locator('main'), 'contact page');
  // Validation in French before any request.
  await page.getByRole('button', { name: /Envoyer le message/ }).click();
  await visible(page, 'Choisissez un sujet.');
  await fillContact(page, { urgent: true, phone: '+212 600 000 000' });
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith('/api/send-email') && r.method() === 'POST'),
    page.getByRole('button', { name: /Envoyer le message/ }).click(),
  ]);
  const body = req.postDataJSON();
  assert(
    JSON.stringify(Object.keys(body)) === JSON.stringify(['name', 'email', 'subject', 'message']),
    `body keys ${Object.keys(body)}`,
  );
  assert(body.subject === '[URGENT] Problème de réservation', `subject ${body.subject}`);
  assert(
    body.message === 'Téléphone: +212 600 000 000\n\nMessage de test du formulaire de contact (flux navigateur P14).',
    `message ${JSON.stringify(body.message)}`,
  );
  const res = await req.response();
  assert(res?.status() === 200, `status ${res?.status()}`);
  assert(/Message reçu/.test((await res.json()).message), 'server answer');
  await page.getByRole('heading', { name: 'Message reçu' }).waitFor();
  // Back to the form: name and e-mail kept, the rest cleared.
  await page.getByRole('button', { name: 'Écrire un autre message' }).click();
  assert((await page.getByLabel('Nom *').inputValue()) === 'Test P14 navigateur', 'name kept');
  assert((await page.getByLabel('Message *').inputValue()) === '', 'message cleared');
});

await flow(
  'contact: a server failure shows inline, in French, and the text stays',
  async (page) => {
    await page.route('**/api/send-email', (r) =>
      r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'Bad gateway' }) }),
    );
    await page.goto(`${APP}/contact-us`);
    await fillContact(page);
    await page.getByRole('button', { name: /Envoyer le message/ }).click();
    const alert = page.getByRole('alert').filter({ hasText: 'Échec de l’envoi du message' });
    await alert.waitFor();
    assert(
      (await page.getByLabel('Message *').inputValue()).startsWith('Message de test'),
      'message kept after the error',
    );
  },
  { expectHttp: [{ status: 502, method: 'POST', path: '/api/send-email' }] },
);

/* ── http: legal pages, about, FAQ ───────────────────────────────────────── */

await flow('terms: legacy text, contents, anchors and the PDF download', async (page) => {
  await page.goto(`${APP}/pages/terms-condition`);
  await page.getByRole('heading', { level: 1, name: 'Politiques Client B2C' }).waitFor();
  await visible(page, 'Dernière mise à jour : Mars 2026 — Version 1.3');
  await page.getByRole('heading', { name: 'Conditions Générales d\'Utilisation Client' }).waitFor();
  // The PDF: same URL and file name as the legacy site, served by the app.
  const link = page.getByRole('link', { name: 'Télécharger le PDF' }).first();
  assert((await link.getAttribute('href')) === PDF, 'pdf href');
  assert((await link.getAttribute('download')) === 'CarDND-Politiques-Client-B2C.pdf', 'pdf file name');
  const pdf = await page.request.get(`${APP}${PDF}`);
  assert(pdf.status() === 200 && /pdf/.test(pdf.headers()['content-type'] ?? ''), `pdf ${pdf.status()}`);
  assert((await pdf.body()).subarray(0, 5).toString() === '%PDF-', 'pdf bytes');
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  assert(download.suggestedFilename() === 'CarDND-Politiques-Client-B2C.pdf', `download ${download.suggestedFilename()}`);
  // Contents → annex; the URL takes the legacy anchor.
  await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: 'Annexe A — Annulations' }).click();
  await page.waitForFunction(() => window.location.hash === '#annexe-a');
  await page.getByRole('heading', { name: /Annexe A — Politiques d'Annulation/ }).waitFor();
  await visible(page, 'Remboursement : 1 750 − 525 =');
  // The logo the backend's sign-up and password e-mails load from the site (Decision 92).
  const logo = await page.request.get(`${APP}/assets/img/logo-smalln.png`);
  assert(logo.status() === 200 && logo.headers()['content-type'] === 'image/png', `e-mail logo ${logo.status()}`);
  // Let the smooth scroll to the annex end first: on a loaded machine it can still be running and carry the
  // page past the next anchor.
  await page.waitForFunction(
    () => {
      const w = /** @type {any} */ (window);
      const same = w.__lastScrollY === window.scrollY;
      w.__lastScrollY = window.scrollY;
      return same;
    },
    null,
    { polling: 250 },
  );
  // An old link to an article lands on it.
  await page.goto(`${APP}/pages/terms-condition#art-12`);
  await page.waitForTimeout(600);
  const top = await page.locator('#art-12').evaluate((el) => el.getBoundingClientRect().top);
  assert(top >= 0 && top < 400, `#art-12 in view (top ${top})`);
  const mail = await page.locator('#art-12 a[href^="mailto:"]').getAttribute('href');
  assert(mail === 'mailto:privacy@cardnd.com', `privacy mail ${mail}`);
});

await flow('privacy: legacy sections, payment shortcut to §7, Stripe link', async (page) => {
  await page.goto(`${APP}/pages/privacy-policy`);
  await page.getByRole('heading', { level: 1, name: 'Politique de Confidentialité' }).waitFor();
  const toc = page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link');
  assert((await toc.count()) === 15, `15 contents entries, got ${await toc.count()}`);
  await page.getByRole('link', { name: 'Paiement sécurisé — Stripe, PCI-DSS Niveau 1' }).click();
  await page.waitForFunction(() => window.location.hash === '#section-7');
  await page.getByRole('heading', { name: '7.3 Comment se déroule le paiement : pré-autorisation, puis débit' }).waitFor();
  const stripe = await page.locator('#section-7 a[href="https://stripe.com/privacy"]').count();
  assert(stripe >= 2, 'Stripe policy links (inline and button)');
});

await flow('about and FAQ: legacy texts, FAQ JSON-LD', async (page) => {
  await page.goto(`${APP}/pages/aboutUs`);
  await page.getByRole('heading', { level: 1, name: 'Votre plateforme de location de voitures fiable' }).waitFor();
  await page.getByRole('heading', { name: 'Louez Mieux. Vivez Heureux.' }).waitFor();
  await page.getByRole('heading', { name: 'Pourquoi nous choisir' }).waitFor();
  await page.getByRole('link', { name: /Questions Fréquemment Posées/ }).click();
  await page.waitForURL(`${APP}/pages/faq`);
  await page.getByRole('heading', { level: 2, name: 'Réservation et location au Maroc' }).waitFor();
  await page.getByRole('button', { name: 'Modes de paiement' }).click();
  await visible(page, 'Selon le mode de paiement affiché au moment de réserver.');
  const ld = await page.evaluate(() =>
    [...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => [JSON.parse(s.textContent)].flat())
      .find((o) => o['@type'] === 'FAQPage'),
  );
  assert(ld?.mainEntity?.length === 18, `FAQPage with 18 questions, got ${ld?.mainEntity?.length}`);
});

await flow(
  'terms on mobile: contents row, no horizontal scroll',
  async (page) => {
    await page.goto(`${APP}/pages/terms-condition`);
    await page.getByRole('heading', { level: 1, name: 'Politiques Client B2C' }).waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 0, `page overflows by ${overflow}px`);
    await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: /Vos droits/ }).click();
    await page.waitForFunction(() => window.location.hash === '#art-12');
  },
  { viewport: { width: 390, height: 844 }, mobile: true },
);

/* ── Mock mode: the form, and the support contacts on the confirmation pages and the profile ─────────── */

await flow(
  'mock: contact form sends and shows the sent state',
  async (page) => {
    await page.goto(`${MOCK}/contact-us`);
    await page.getByRole('heading', { level: 1, name: /Contactez/ }).waitFor();
    await supportLinks(page.locator('main'), 'contact page (mock)');
    await fillContact(page, { urgent: true });
    await page.getByRole('button', { name: /Envoyer le message/ }).click();
    await page.getByRole('heading', { name: 'Message reçu' }).waitFor();
  },
  { base: MOCK },
);

await flow(
  'mock: vehicle confirmation offers phone, WhatsApp (with the reference) and e-mail, no chat button',
  async (page) => {
    const q = 'city=Marrakech&type=car&startDate=2026-11-13&returnDate=2026-11-17&pickupTime=10%3A00&returnTime=10%3A00';
    await page.goto(`${MOCK}/pages/booking-detail/clio?${q}`);
    const terms = page.getByRole('checkbox', { name: /Conditions générales/ });
    if (!(await terms.isChecked())) await terms.check({ force: true });
    await page.locator('button:visible', { hasText: 'Pré-autoriser' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /Pré-autoriser/ }).click();
    await page.waitForURL(/\/pages\/booking-success\?id=/);
    await page.getByText('Demande reçue').waitFor();
    const help = page.getByRole('list', { name: 'Contacter l’assistance' });
    await supportLinks(help, 'vehicle confirmation');
    const wa = await help.getByRole('link', { name: 'WhatsApp' }).getAttribute('href');
    const text = decodeURIComponent(new URL(wa).searchParams.get('text') ?? '');
    assert(/^Bonjour CARDND, j'ai besoin d'aide avec ma demande de réservation \S+\.$/.test(text), `WhatsApp text ${text}`);
    assert((await page.getByRole('link', { name: 'Chat Cardnd' }).count()) === 0, 'chat CTA still shown');
  },
  { base: MOCK },
);

await flow(
  'mock: experience success page has the support contacts (no placeholder phone)',
  async (page) => {
    await page.goto(`${MOCK}/activities/details/agafay?date=2026-11-12&pack=agafay-p0&adults=2&children=0`);
    await page.locator('button:visible', { hasText: /^Réserver/ }).first().click();
    await page.waitForURL(/\/activities\/checkout\/agafay\?/);
    await page.getByRole('checkbox', { name: /Conditions générales/ }).check({ force: true });
    await page.locator('button:visible', { hasText: /^Payer/ }).first().click();
    await page.locator('button:visible', { hasText: /^Pré-autoriser/ }).first().click();
    await page.waitForURL(/\/activities\/booking-success\//);
    await page.getByText('Paiement effectué').waitFor();
    await supportLinks(page.getByRole('list', { name: 'Contacter l’assistance' }), 'experience success');
  },
  { base: MOCK },
);

await flow(
  'mock: profile Assistance row with phone, WhatsApp and e-mail',
  async (page) => {
    await page.goto(`${MOCK}/user/user-profile/profile`);
    await page.getByRole('link', { name: /Assistance/ }).first().waitFor();
    await supportLinks(page.getByRole('list', { name: 'Contacter l’assistance' }), 'profile');
    await page.goto(`${MOCK}/user/user-profile/profile?as=guest`);
    await page.getByRole('link', { name: /Assistance/ }).first().waitFor();
    await supportLinks(page.getByRole('list', { name: 'Contacter l’assistance' }), 'profile (signed out)');
  },
  { base: MOCK },
);

await browser.close();
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
