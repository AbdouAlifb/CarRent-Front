#!/usr/bin/env node
/**
 * Browser flows of P12 (English translations, phase A: foundation, shell, shared components, content, auth,
 * partner, agency, 404). In http mode against the LOCAL backend and in mock mode. Never targets api.cardnd.com.
 *
 *   VITE_DATA_SOURCE=http npx vite --port 5300 --strictPort
 *   VITE_DATA_SOURCE=mock npx vite --port 5301 --strictPort
 *   APP_URL=http://localhost:5300 MOCK_URL=http://localhost:5301 CHROMIUM_PATH=/opt/pw-browsers/chromium \
 *     node e2e/i18n-flows.mjs
 *
 * The language is switched the way a visitor does it (header «Langue et devise» → «English»), then checked on
 * the shell, the home page, the content and auth pages, a price and a date; a reload keeps English
 * (`cardnd.lang`, `<html lang="en">`); switching back gives the French interface again.
 * Each flow fails on an assertion, a console error, a page error or an unexpected HTTP error.
 * Screenshots: e2e/.out/i18n/<flow>.png. Exit code 1 when a flow fails.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/i18n');
fs.mkdirSync(OUT, { recursive: true });
const APP = (process.env.APP_URL ?? 'http://localhost:5300').replace(/\/$/, '');
const MOCK = (process.env.MOCK_URL ?? 'http://localhost:5301').replace(/\/$/, '');
for (const u of [APP, MOCK]) if (u && /cardnd\.com/i.test(u)) throw new Error('local only');
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;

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

async function flow(
  name,
  fn,
  { base = APP, expectHttp = [], viewport = { width: 1360, height: 900 }, mobile = false, locale = 'fr-FR' } = {},
) {
  if (ONLY && !ONLY.test(name)) return;
  if (!base) {
    console.log(`- ${name} (skipped: no URL)`);
    return;
  }
  const context = await browser.newContext({ viewport, locale, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  await context.addInitScript(QUIET);
  const page = await context.newPage();
  const problems = [];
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
    if (!expectHttp.some((x) => x.status === r.status() && (!x.path || x.path === url.pathname)))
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
    console.log(
      `✗ ${name}\n   ${String(e.message ?? e)
        .split('\n')
        .join('\n   ')}`,
    );
  } finally {
    const file = path.join(
      OUT,
      `${name
        .replace(/[^a-z0-9]+/gi, '-')
        .toLowerCase()
        .slice(0, 80)}.png`,
    );
    await page.screenshot({ path: file, fullPage: false }).catch(() => {});
    await context.close();
  }
}

const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};
const visible = (page, text, timeout = 15_000) =>
  page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
const htmlLang = (page) => page.evaluate(() => document.documentElement.lang);
const storedLang = (page) => page.evaluate(() => localStorage.getItem('cardnd.lang'));

/** The visitor's way: header «Langue et devise» (or «Language and currency») → the language. */
async function pickLanguage(page, label) {
  await page
    .getByRole('button', { name: /^(Langue et devise|Language and currency)$/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: /^(Langue et devise|Language and currency)$/ });
  await dialog.getByRole('radio', { name: new RegExp(`^${label}`) }).click();
  await page.keyboard.press('Escape');
}

/* ── http: the switch, the shell, persistence ──────────────────────────────── */

await flow('switch to English in the preferences, shell in English, reload keeps it, switch back', async (page) => {
  await page.goto(`${APP}/`);
  await page.getByRole('button', { name: 'Langue et devise' }).waitFor();
  assert((await htmlLang(page)) === 'fr', 'html lang fr at first');
  const dialogLangs = async () => {
    await page
      .getByRole('button', { name: /^(Langue et devise|Language and currency)$/ })
      .first()
      .click();
    const radios = await page.getByRole('dialog').getByRole('radio').allInnerTexts();
    await page.keyboard.press('Escape');
    return radios.map((r) => r.replace(/\s+/g, ' ').trim());
  };
  const langs = await dialogLangs();
  assert(langs.some((l) => l.startsWith('Français')) && langs.some((l) => l.startsWith('English')), langs.join('|'));
  assert(!langs.some((l) => /العربية|Arabe|Arabic/.test(l)), `Arabic is hidden: ${langs.join('|')}`);

  await pickLanguage(page, 'English');
  await page.getByRole('button', { name: 'Language and currency' }).waitFor();
  assert((await htmlLang(page)) === 'en', 'html lang en after the switch');
  assert((await storedLang(page)) === '"en"', `cardnd.lang = ${await storedLang(page)}`);
  // Header and universe switch
  await page.getByRole('button', { name: 'Account menu' }).waitFor();
  await page
    .getByRole('button', { name: /^Vehicles/ })
    .first()
    .waitFor();
  await page
    .getByRole('button', { name: /^Experiences/ })
    .first()
    .waitFor();
  await page.getByRole('link', { name: 'Join as a partner' }).first().waitFor();
  // Footer
  const footer = page.locator('footer');
  for (const text of [
    'Rent',
    'Your account',
    'My bookings',
    'Terms and conditions',
    'Privacy',
    'Offers and news by email',
  ]) {
    await footer.getByText(text, { exact: true }).first().waitFor();
  }
  await footer.getByText(/Prices in MAD · Secure payment by Stripe/).waitFor();
  await footer.getByText(/© \d{4} Cardnd · Verified agencies in Morocco/).waitFor();
  // Newsletter validation in English
  await footer.getByRole('button', { name: 'Subscribe' }).click();
  await footer.getByText('Enter your email.').waitFor();
  // Account menu
  await page.getByRole('button', { name: 'Account menu' }).click();
  const menu = page.getByRole('menu', { name: 'Account' });
  await menu.getByRole('menuitem', { name: /Sign in/ }).waitFor();
  await menu.getByRole('menuitem', { name: /Create an account/ }).waitFor();
  await menu.getByRole('menuitem', { name: /English · MAD/ }).waitFor();
  await menu.getByRole('menuitem', { name: /Support/ }).waitFor();
  await page.keyboard.press('Escape');
  // Head tags follow the language; the canonical URL does not change.
  assert(/^Car rental Morocco: verified agencies, motorbikes/.test(await page.title()), `title: ${await page.title()}`);
  assert(
    (await page.locator('meta[property="og:locale"]').last().getAttribute('content')) === 'en_GB',
    'og:locale en_GB',
  );

  // Reload: the choice persists.
  await page.reload();
  await page.getByRole('button', { name: 'Language and currency' }).waitFor();
  assert((await htmlLang(page)) === 'en', 'html lang en after reload');
  await page.locator('footer').getByText('Your account', { exact: true }).waitFor();

  // Switch back to French.
  await pickLanguage(page, 'Français');
  await page.getByRole('button', { name: 'Langue et devise' }).waitFor();
  assert((await htmlLang(page)) === 'fr', 'html lang fr after switching back');
  assert((await storedLang(page)) === '"fr"', `cardnd.lang = ${await storedLang(page)}`);
  await page.locator('footer').getByText('Votre compte', { exact: true }).waitFor();
  assert(/^Location voiture Maroc\u00a0: agences vérifiées, motos/.test(await page.title()), `title: ${await page.title()}`);
});

await flow(
  'first visit with an English browser stays French; a stored `ar` reads as French',
  async (page) => {
    await page.goto(`${APP}/pages/aboutUs`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert((await htmlLang(page)) === 'fr', 'French for an en-US browser (Decision 93)');
    await page.getByText('Pourquoi nous choisir').first().waitFor();
    await page.evaluate(() => localStorage.setItem('cardnd.lang', '"ar"'));
    await page.reload();
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert((await htmlLang(page)) === 'fr', 'stored ar → French');
    await page.getByRole('button', { name: 'Langue et devise' }).waitFor();
  },
  { locale: 'en-US' },
);

/* ── http: content and auth pages in English ───────────────────────────────── */

const ENGLISH = () => localStorage.setItem('cardnd.lang', '"en"');

await flow(
  'content pages in English (about, FAQ, privacy, terms in French with the note, contact, 404)',
  async (page, context) => {
    await context.addInitScript(ENGLISH);
    await page.goto(`${APP}/pages/aboutUs`);
    await page.getByRole('heading', { level: 1, name: 'Your Trusted Marketplace for Car Rentals' }).waitFor();
    await page.getByRole('heading', { name: 'Why Choose Us' }).waitFor();
    await page.getByText('Ready to go?').waitFor();
    assert((await page.title()) === 'About Cardnd · Cardnd', `about title: ${await page.title()}`);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert(canonical === 'https://cardnd.com/pages/aboutUs', `canonical unchanged: ${canonical}`);

    await page.goto(`${APP}/pages/faq`);
    await page.getByRole('heading', { level: 1, name: /Frequently asked/ }).waitFor();
    await page.getByRole('button', { name: 'How to book a car in Morocco?' }).waitFor();
    await page
      .getByText(/9 questions/)
      .first()
      .waitFor();

    await page.goto(`${APP}/pages/privacy-policy`);
    await page.getByRole('heading', { level: 1, name: 'Privacy Policy' }).waitFor();
    await page.getByText('A question about this text?').waitFor();

    await page.goto(`${APP}/pages/terms-condition`);
    await page.getByText('This document is only available in French. The French version is the binding one.').waitFor();
    const docLang = await page.locator('main [lang="fr"]').count();
    assert(docLang > 0, 'the French terms carry lang="fr"');
    await page
      .getByText('Une question sur ce texte ?')
      .waitFor({ state: 'detached', timeout: 1000 })
      .catch(() => {});
    await page.getByText('A question about this text?').waitFor();

    await page.goto(`${APP}/contact-us`);
    await page.getByRole('heading', { level: 1, name: 'Contact support.' }).waitFor();
    await page.getByRole('button', { name: /Send the message/ }).click();
    await visible(page, 'Choose a subject.');
    await visible(page, 'Enter your name.');
    const options = await page.getByLabel('Subject *').locator('option').allInnerTexts();
    assert(options.includes('Payment problem'), `subjects in English: ${options.join('|')}`);

    await page.goto(`${APP}/no-such-page`);
    await page.getByRole('heading', { level: 1, name: 'Page not found.' }).waitFor();
    await page.getByRole('link', { name: 'Back to home' }).waitFor();
  },
);

await flow(
  'auth pages in English (options, sign-in form, server error, sign-up, forgot password)',
  async (page, context) => {
    await context.addInitScript(ENGLISH);
    await page.goto(`${APP}/authentication/login`);
    await page.getByRole('heading', { level: 1, name: 'Welcome back.' }).waitFor();
    await page.getByRole('button', { name: /Continue with Google/ }).waitFor();
    await page.getByRole('button', { name: /Sign in with email and password/ }).click();
    await page.getByRole('heading', { level: 1, name: 'Sign in.' }).waitFor();
    await page.getByRole('button', { name: /^Sign in$/ }).click();
    await visible(page, 'Enter your email.');
    await visible(page, 'Enter your password.');
    await page.getByLabel('Email *').fill(`p12.nobody.${Date.now()}@cardnd.test`);
    await page.getByLabel('Password *').fill('Wrong-password-1');
    await page.getByRole('button', { name: /^Sign in$/ }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: /Incorrect email or password|No account exists with this email/ })
      .waitFor();
    assert(/Sign in · Cardnd/.test(await page.title()), `login title: ${await page.title()}`);

    await page.goto(`${APP}/authentication/register`);
    await page.getByRole('heading', { level: 1, name: 'Create an account.' }).waitFor();
    await page.getByText(/By creating an account, you accept the/).waitFor();
    await page.getByRole('link', { name: 'Terms and conditions' }).waitFor();
    await page.getByLabel('Password *').fill('abc');
    await page.getByRole('list', { name: 'Password rules' }).getByText('1 capital letter').waitFor();

    await page.goto(`${APP}/authentication/forgot-password`);
    await page.getByRole('heading', { level: 1, name: 'Forgot your password?' }).waitFor();
    await page.getByRole('button', { name: 'Send the code' }).waitFor();
  },
  { expectHttp: [{ status: 401 }, { status: 404 }, { status: 400 }] },
);

/* ── mock: price, dates, cards, currency, mobile bars ──────────────────────── */

await flow(
  'mock: prices and dates in English (cards, search pill), currency switch, partner and agency pages',
  async (page, context) => {
    await context.addInitScript(ENGLISH);
    await page.goto(`${MOCK}/listings/listing-grid?city=Marrakech&type=car`);
    const card = page.locator('article').filter({ hasText: '/ day' }).first();
    await card.waitFor();
    const cardText = (await card.innerText()).replace(/\s+/g, ' ');
    assert(/\d{1,3}(,\d{3})*\s?MAD/.test(cardText), `English price: ${cardText}`);
    assert(/Deposit \d[\d,]*\s?MAD/.test(cardText) && /\d+ days?/.test(cardText), `card in English: ${cardText}`);
    // The search pill: «Marrakech · 13 → 17 Nov · 4 days»
    const pill = await page.getByRole('button', { name: 'Edit search' }).first().innerText();
    assert(/\d{1,2} (→ \d{1,2} )?[A-Z][a-z]{2}/.test(pill) && /\d+ days?/.test(pill), `pill: ${pill}`);

    await page.getByRole('button', { name: 'Language and currency' }).click();
    await page.getByRole('dialog').getByRole('radio', { name: /EUR/ }).click();
    await page.keyboard.press('Escape');
    await page.locator('article').filter({ hasText: /€\d/ }).first().waitFor();

    await page.goto(`${MOCK}/join-us`);
    await page.getByRole('heading', { level: 1, name: /Your agency, in your pocket/ }).waitFor();
    await page.getByText('Step 1').waitFor();
    await page.getByRole('button', { name: 'How much does it cost?' }).waitFor();
    await page.getByRole('link', { name: 'Get Cardnd on Google Play' }).first().waitFor();

    // The demo agency (reached by its slug): verified pill, «Partner since November 2026»-style date, fleet count.
    await page.goto(`${MOCK}/pages/agency/atlas-cars-marrakech`);
    await page.getByText('Verified agency').waitFor();
    await page.getByText(/^Partner since [A-Z][a-z]+ \d{4}$/).waitFor();
    await page.getByText(/^\d+ vehicles?$/).waitFor();
    assert(/· rental in /.test(await page.title()), `agency title: ${await page.title()}`);
  },
  { base: MOCK },
);

await flow(
  'mock: mobile bars and menus in English',
  async (page, context) => {
    await context.addInitScript(ENGLISH);
    await page.goto(`${MOCK}/pages/faq`);
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.getByText('Explore').waitFor();
    await nav.getByText('Trips').waitFor();
    await nav.getByRole('button', { name: 'Search for a vehicle' }).waitFor();
    await page.getByRole('button', { name: 'Back' }).waitFor();
    await page.getByText('FAQ', { exact: true }).first().waitFor();
    assert((await htmlLang(page)) === 'en', 'html lang en (mobile)');
  },
  { base: MOCK, viewport: { width: 390, height: 844 }, mobile: true },
);

await browser.close();
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
