#!/usr/bin/env node
/**
 * Browser flows of the platform packages (P7 Google sign-in, P8 live chat, P10 SEO heads, P11 newsletter,
 * app banner, marketing consent, payment announcement), in http mode against the LOCAL backend and in
 * mock mode. Never targets api.cardnd.com; Google's script and the Google endpoint are stubbed.
 *
 *   # http app with a (fake) Google client id, and the demo app:
 *   VITE_DATA_SOURCE=http REACT_APP_GOOGLE_CLIENT_ID=e2e-client-id.apps.googleusercontent.com npx vite --port 5183
 *   VITE_DATA_SOURCE=mock npx vite --port 5184
 *   APP_URL=http://localhost:5183 MOCK_URL=http://localhost:5184 CHROMIUM_PATH=/opt/pw-browsers/chromium \
 *     node e2e/platform-flows.mjs
 *
 * Each flow fails on an assertion, a console error, a page error or an unexpected HTTP error.
 * Screenshots: e2e/.out/platform/<flow>.png. Exit code 1 when a flow fails.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { io } from 'socket.io-client';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'e2e/.out/platform');
fs.mkdirSync(OUT, { recursive: true });
const APP = (process.env.APP_URL ?? 'http://localhost:5183').replace(/\/$/, '');
const MOCK = (process.env.MOCK_URL ?? '').replace(/\/$/, '');
const API = (process.env.LOCAL_API_URL ?? 'http://127.0.0.1:5055').replace(/\/$/, '');
for (const u of [APP, MOCK, API]) if (u && /cardnd\.com/i.test(u)) throw new Error('local only');
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;

/** Dedicated client (clean chat, consent unanswered) and a support agent token (e2e/platform-fixtures.cjs). */
const F = JSON.parse(
  execFileSync('node', [path.join(ROOT, 'e2e/platform-fixtures.cjs')], { encoding: 'utf8' }).trim().split('\n').pop(),
);

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];

/** Promotional layers are off for automated browsers: flows that test them pretend not to be one. */
const HUMAN = () => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });

async function flow(
  name,
  fn,
  { base = APP, expectHttp = [], ignoreConsole = [], context: ctxOptions = {}, human = false } = {},
) {
  if (ONLY && !ONLY.test(name)) return;
  if (!base) {
    console.log(`- ${name} (skipped: no URL)`);
    return;
  }
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'fr-FR', ...ctxOptions });
  if (human) await context.addInitScript(HUMAN);
  const page = await context.newPage();
  const problems = [];
  const expected = (status, method, pathname) =>
    expectHttp.some((x) => x.status === status && (!x.method || x.method === method) && (!x.path || x.path === pathname));
  const watch = (p) => {
    p.on('console', (m) => {
      if (m.type() !== 'error' || ignoreConsole.some((re) => re.test(m.text()))) return;
      const s = /status of (\d{3})/.exec(m.text())?.[1];
      if (s && expectHttp.some((x) => x.status === Number(s))) return;
      problems.push(`console: ${m.text()}`);
    });
    p.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    p.on('response', (r) => {
      const url = new URL(r.url());
      if (!url.pathname.startsWith('/api/') || r.status() < 400) return;
      if (!expected(r.status(), r.request().method(), url.pathname))
        problems.push(`http: ${r.request().method()} ${url.pathname} → ${r.status()}`);
    });
  };
  watch(page);
  context.on('page', watch);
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
const absent = async (page, text, ms = 0) => {
  if (ms) await page.waitForTimeout(ms);
  if (await page.getByText(text, { exact: false }).count()) throw new Error(`unexpected: «${text}»`);
};
const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};

async function api(method, url, body, token) {
  const res = await fetch(`${API}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${JSON.stringify(json)}`);
  return json;
}

async function signIn(page, base = APP) {
  await page.goto(`${base}/authentication/login?step=email`);
  await page.getByLabel('E-mail *').fill(F.email);
  await page.getByLabel('Mot de passe *').fill(F.password);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/authentication'), { timeout: 15_000 });
}

/** The session as the old site stores it (legacy keys), set before the app boots. */
const seedSession = (context) =>
  context.addInitScript(
    ([token, client]) => {
      try {
        localStorage.setItem('jwt_token', token);
        localStorage.setItem('auth_client', JSON.stringify(client));
      } catch {
        /* about:blank */
      }
    },
    [F.clientToken, F.client],
  );

/** The support agent, on its own socket (typing indicator). */
function agentSocket(conversationId) {
  return new Promise((resolve, reject) => {
    const s = io(API, { path: '/socket.io', auth: { token: F.agentToken }, transports: ['websocket'] });
    const timer = setTimeout(() => reject(new Error('agent socket did not connect')), 8000);
    s.on('connect', () => {
      s.emit('register');
      s.emit('chat:join', { conversationId });
      clearTimeout(timer);
      setTimeout(() => resolve(s), 500);
    });
  });
}

const threadIdOf = (page) => new URL(page.url()).searchParams.get('thread');
let supportId = '';

/* ── P8: live chat (http) ──────────────────────────────────────────────── */

await flow('chat: first message creates the support thread, bot reply and agent reply live', async (page) => {
  await signIn(page);
  await page.goto(`${APP}/user/user-messages`);
  await page.evaluate(() => {
    window.__noReload = true;
  });
  await page.getByRole('button', { name: /Support Cardnd.*Démarrer une conversation/ }).click();
  await page.getByLabel('Votre message').fill('Bonjour, j’ai une question sur ma réservation.');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  // The bot greets, hands over to an agent, and the message is posted — no reload.
  await visible(page, 'Un agent va prendre en charge votre conversation');
  await visible(page, 'j’ai une question sur ma réservation');
  await page.waitForURL((u) => {
    const t = u.searchParams.get('thread');
    return !!t && t !== 'support-new';
  });
  supportId = threadIdOf(page);

  // Live: no 3 s polling of the conversations while the socket is connected.
  const polls = [];
  const onReq = (r) => r.url().includes('/api/conversations/my') && polls.push(Date.now());
  page.on('request', onReq);
  await page.waitForTimeout(7000);
  page.off('request', onReq);
  assert(polls.length <= 1, `conversations polled ${polls.length} times in 7 s while live`);

  // The agent types (socket), then answers (REST): both appear without reload.
  const agent = await agentSocket(supportId);
  agent.emit('chat:typing_start', { conversationId: supportId });
  await page.getByRole('status', { name: 'En train d’écrire' }).waitFor({ timeout: 8000 });
  await api('POST', `/api/conversations/${supportId}/messages`, { content: 'Bonjour, je regarde votre dossier.' }, F.agentToken);
  await visible(page, 'je regarde votre dossier', 8000);
  agent.emit('chat:typing_stop', { conversationId: supportId });
  agent.disconnect();
  await page.getByRole('status', { name: 'En train d’écrire' }).waitFor({ state: 'detached', timeout: 8000 });
  assert(await page.evaluate(() => window.__noReload === true), 'the page reloaded');
});

await flow('chat: toast and unread badge outside the messages page', async (page) => {
  assert(supportId, 'no support thread from the previous flow');
  await signIn(page);
  await page.goto(`${APP}/user/user-messages?thread=${supportId}`);
  await visible(page, 'je regarde votre dossier');
  await page.getByRole('link', { name: 'Cardnd, accueil' }).click();
  await page.waitForURL(`${APP}/`);
  await page.waitForTimeout(800);
  const chat = page.getByRole('banner').getByRole('button', { name: /^Messages/ });
  assert((await chat.getAttribute('aria-label')) === 'Messages', 'badge before any new message');
  await api('POST', `/api/conversations/${supportId}/messages`, { content: 'Votre véhicule est prêt.' }, F.agentToken);
  await visible(page, 'Support Cardnd : Votre véhicule est prêt.', 8000);
  await page.getByRole('banner').getByRole('button', { name: 'Messages, 1 non lu' }).waitFor({ timeout: 8000 });
  await api('POST', `/api/conversations/${supportId}/messages`, { content: 'Le contrat est signé.' }, F.agentToken);
  await page.getByRole('banner').getByRole('button', { name: 'Messages, 2 non lus' }).waitFor({ timeout: 8000 });
  assert((await chat.locator('span').last().textContent())?.trim() === '2', 'badge count');
  // Reading the conversation clears it.
  await chat.click();
  await page.getByRole('button', { name: /Support Cardnd/ }).click();
  await visible(page, 'Le contrat est signé.');
  await page.getByRole('banner').getByRole('button', { name: 'Messages', exact: true }).waitFor({ timeout: 8000 });
});

await flow('chat: resolved live, rating, «Nouvelle conversation»', async (page) => {
  assert(supportId, 'no support thread from the previous flow');
  await signIn(page);
  await page.goto(`${APP}/user/user-messages?thread=${supportId}`);
  await visible(page, 'Le contrat est signé.');
  await api('PATCH', `/api/conversations/${supportId}/status`, { status: 'resolved' }, F.agentToken);
  await visible(page, 'Comment évaluez-vous cette assistance ?', 8000);
  assert((await page.getByLabel('Votre message').count()) === 0, 'composer still shown once resolved');
  await page.getByRole('button', { name: '5 sur 5' }).click();
  await visible(page, 'Merci pour votre évaluation !');
  await page.getByRole('button', { name: 'Nouvelle conversation' }).click();
  await page.waitForURL((u) => u.searchParams.get('thread') === 'support-new');
  await page.getByLabel('Votre message').waitFor();
});

await flow('chat: bot choices of a conversation opened elsewhere (app)', async (page) => {
  // The mobile app opens the support conversation on display: the bot asks for a topic.
  await api('POST', '/api/conversations', null, F.clientToken);
  await signIn(page);
  await page.goto(`${APP}/user/user-messages`);
  await page.getByRole('button', { name: /Support Cardnd/ }).click();
  await visible(page, 'Choisissez un sujet');
  await page.getByRole('button', { name: 'Paiement', exact: true }).click();
  await page.getByRole('button', { name: 'Le paiement en ligne est-il sécurisé ?' }).click({ timeout: 10_000 });
  await visible(page, 'sont sécurisés', 10_000);
  await page.getByRole('button', { name: 'Oui, merci' }).click({ timeout: 10_000 });
  await page.getByRole('group', { name: 'Votre note' }).waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: '4 sur 5' }).click();
  await visible(page, 'Cette conversation a été résolue.', 10_000);
  await page.getByRole('button', { name: 'Nouvelle conversation' }).waitFor();
});

await flow('chat (en): thread list, composer, typing, support rating, «New conversation»', async (page, context) => {
  // English chosen (stored language, e2e/i18n-flows.mjs) and the session set before the app boots.
  await seedSession(context);
  await context.addInitScript(() => {
    try {
      localStorage.setItem('cardnd.lang', '"en"');
    } catch {
      /* about:blank */
    }
  });
  await page.goto(`${APP}/user/user-messages`);
  await page.getByRole('heading', { level: 1, name: 'Your messages' }).waitFor();
  await visible(page, 'Select a conversation');
  await visible(page, 'Cardnd support and partner agencies.');
  await visible(page, 'Your messages with the agency go through Cardnd.');
  // The latest support conversation (resolved by the flows above), named in English.
  await page.getByRole('list', { name: 'Conversations' }).getByRole('button', { name: /^Cardnd support/ }).click();
  await visible(page, 'This conversation has been resolved.');
  await visible(page, 'Conversation resolved');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await page.waitForURL((u) => u.searchParams.get('thread') === 'support-new');
  // The draft: English name and subtitle, day label, composer, suggestions.
  await page.getByRole('log', { name: 'Conversation with Cardnd support' }).getByText('Today', { exact: true }).waitFor();
  // The draft's subtitle (the support's name; the bar title with the same text is hidden on desktop).
  await page.getByText('Cardnd support', { exact: true }).filter({ visible: true }).first().waitFor();
  const field = page.getByLabel('Your message');
  assert((await field.getAttribute('placeholder')) === 'Write a message…', 'composer placeholder');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await visible(page, 'Write your message.');
  for (const q of ['Delivery to my address', 'Get my invoice', 'Cancel a booking']) await page.getByRole('button', { name: q }).waitFor();
  // A suggestion is sent as the client's own words, in English.
  const sent = page.waitForRequest((r) => r.method() === 'POST' && /\/api\/conversations\/[^/]+\/messages$/.test(new URL(r.url()).pathname));
  await page.getByRole('button', { name: 'Change my dates' }).click();
  assert((await sent).postDataJSON()?.content === 'Change my dates', 'suggestion sent in English');
  await page.waitForURL((u) => {
    const t = u.searchParams.get('thread');
    return !!t && t !== 'support-new';
  });
  const id = threadIdOf(page);
  await page.getByRole('log').getByText('Change my dates').first().waitFor();
  const agent = await agentSocket(id);
  agent.emit('chat:typing_start', { conversationId: id });
  await page.getByRole('status', { name: 'Typing' }).waitFor({ timeout: 8000 });
  agent.emit('chat:typing_stop', { conversationId: id });
  agent.disconnect();
  // Resolved live: the support rating, then «New conversation».
  await api('PATCH', `/api/conversations/${id}/status`, { status: 'resolved' }, F.agentToken);
  await visible(page, 'How would you rate this support?', 8000);
  assert((await page.getByLabel('Your message').count()) === 0, 'composer still shown once resolved');
  await page.getByRole('group', { name: 'Your rating' }).getByRole('button', { name: '5 out of 5' }).click();
  await visible(page, 'Thank you for your rating!');
  await absent(page, 'Comment évaluez-vous');
  await absent(page, 'Nouvelle conversation');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await page.waitForURL((u) => u.searchParams.get('thread') === 'support-new');
  await page.getByLabel('Your message').waitFor();
  await page.screenshot({ path: path.join(OUT, 'chat-en.png') });
});

/* ── P11: footer, newsletter, promos (http) ────────────────────────────── */

await flow('footer: links and newsletter (duplicate = success)', async (page) => {
  await page.goto(`${APP}/`);
  const footer = page.locator('footer');
  for (const label of ['À propos', 'FAQ', 'Blog', 'Contact', 'Confidentialité', 'Conditions générales'])
    await footer.getByRole('link', { name: label, exact: true }).waitFor();
  const email = `news.${Date.now()}@example.com`;
  await footer.getByLabel('Votre e-mail').fill('pas-un-email');
  await footer.getByRole('button', { name: 'S’inscrire' }).click();
  await visible(page, 'Adresse e-mail invalide.');
  await footer.getByLabel('Votre e-mail').fill(email);
  await footer.getByRole('button', { name: 'S’inscrire' }).click();
  await visible(page, 'Merci ! Vous recevrez nos offres');
  await footer.getByLabel('Votre e-mail').fill(email);
  await footer.getByRole('button', { name: 'S’inscrire' }).click();
  await visible(page, 'Merci ! Vous recevrez nos offres');
  await footer.getByRole('link', { name: 'À propos', exact: true }).click();
  await page.waitForURL(`${APP}/pages/aboutUs`);
  // The backend answers 500 to an address already subscribed: the app treats it as subscribed.
}, { expectHttp: [{ status: 500, method: 'POST', path: '/api/newsletter/add' }] });

await flow(
  'promos: payment announcement at most 3 times (cardnd_payment_popup_count)',
  async (page) => {
    const dialog = page.getByRole('dialog', { name: 'Nouveau : paiement en ligne' });
    for (let n = 1; n <= 3; n++) {
      await page.goto(`${APP}/`);
      await dialog.waitFor({ timeout: 6000 });
      assert((await page.evaluate(() => localStorage.getItem('cardnd_payment_popup_count'))) === String(n), `count ${n}`);
      if (n === 1) await visible(page, 'n’est débitée qu’à la confirmation'); // copy of the live mode (full)
      if (n === 2) await page.keyboard.press('Escape');
      else await dialog.getByRole('button', { name: 'J’ai compris' }).click();
      await dialog.waitFor({ state: 'detached' });
    }
    await page.goto(`${APP}/`);
    await page.waitForTimeout(3000);
    assert((await dialog.count()) === 0, 'shown a 4th time');
    // Not on other pages.
    await page.evaluate(() => localStorage.removeItem('cardnd_payment_popup_count'));
    await page.goto(`${APP}/pages/faq`);
    await page.waitForTimeout(2500);
    assert((await dialog.count()) === 0, 'shown outside the home page');
  },
  { human: true },
);

await flow(
  'promos: marketing consent (marketing_modal_shown), later then accept',
  async (page, context) => {
    await seedSession(context);
    await context.addInitScript(() => {
      try {
        localStorage.setItem('cardnd_payment_popup_count', '3');
      } catch {
        /* about:blank */
      }
    });
    await page.goto(`${APP}/`);
    const dialog = page.getByRole('dialog', { name: 'Ne manquez aucune promotion' });
    await dialog.waitFor({ timeout: 9000 });
    await dialog.getByRole('button', { name: 'Peut-être plus tard' }).click();
    assert((await page.evaluate(() => sessionStorage.getItem('marketing_modal_shown'))) === 'true', 'session flag');
    await page.reload();
    await page.waitForTimeout(5500);
    assert((await dialog.count()) === 0, 'asked twice in the same tab');
    // A new tab asks again (per-tab flag), accepting records the consent.
    const tab = await context.newPage();
    await tab.goto(`${APP}/`);
    const again = tab.getByRole('dialog', { name: 'Ne manquez aucune promotion' });
    await again.waitFor({ timeout: 9000 });
    const patched = tab.waitForResponse((r) => r.url().includes('/api/client/auth/marketing-consent') && r.status() === 200);
    await again.getByRole('button', { name: 'Oui, je veux recevoir les offres' }).click();
    await patched;
    await again.waitFor({ state: 'detached' });
    const me = await api('GET', '/api/client/auth/me', null, F.clientToken);
    assert(me.marketingConsent === true, 'consent not recorded');
    const third = await context.newPage();
    await third.goto(`${APP}/`);
    await third.waitForTimeout(5500);
    assert((await third.getByRole('dialog', { name: 'Ne manquez aucune promotion' }).count()) === 0, 'asked after accepting');
  },
  { human: true },
);

await flow(
  'promos: app banner on iPhone, dismissed 24 h (appBannerDismissed)',
  async (page, context) => {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('cardnd_payment_popup_count', '3');
      } catch {
        /* about:blank */
      }
    });
    await context.route('https://apps.apple.com/**', (r) => r.fulfill({ status: 200, body: 'App Store (stub)' }));
    await page.goto(`${APP}/`);
    const banner = page.getByRole('complementary', { name: 'Application Cardnd' });
    await banner.waitFor({ timeout: 6000 });
    await visible(page, 'L’appli Cardnd');
    await banner.getByRole('button', { name: 'Fermer la bannière' }).click();
    await banner.waitFor({ state: 'detached' });
    const at = Number(await page.evaluate(() => localStorage.getItem('appBannerDismissed')));
    assert(Math.abs(Date.now() - at) < 60_000, 'dismissal time');
    await page.reload();
    await page.waitForTimeout(1200);
    assert((await banner.count()) === 0, 'banner back within 24 h');
    await page.evaluate(() => localStorage.setItem('appBannerDismissed', String(Date.now() - 25 * 3600 * 1000)));
    await page.reload();
    await banner.waitFor({ timeout: 6000 });
    await banner.getByRole('button', { name: 'Ouvrir' }).click();
    await page.waitForURL(/apps\.apple\.com\/ma\/app\/cardnd\/id6754260216/);
  },
  {
    human: true,
    context: {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    },
  },
);

await flow('promos: none for automated browsers', async (page) => {
  await page.goto(`${APP}/`);
  await page.waitForTimeout(2500);
  assert((await page.getByRole('dialog').count()) === 0, 'a promotional dialog opened for a bot');
});

/* ── P7: Google sign-in (http, Google stubbed) ─────────────────────────── */

const FAKE_GSI = `
  window.google = { accounts: { id: {
    initialize(cfg) { window.__gsi = cfg; },
    renderButton(el, opts) {
      window.__gsiOptions = opts;
      el.innerHTML = '<button type="button" id="gsi-btn">Continuer avec Google (Google)</button>';
      el.querySelector('button').onclick = () => window.__gsi.callback({ credential: 'header.payload.signature' });
    },
  } } };`;

await flow(
  'google: Google button, refused credential in French, then signed in',
  async (page, context) => {
    await context.route('https://accounts.google.com/gsi/client', (r) =>
      r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_GSI }),
    );
    let calls = 0;
    const bodies = [];
    await context.route('**/api/client/auth/google', async (r) => {
      calls++;
      bodies.push(r.request().postDataJSON());
      if (calls === 1)
        return r.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Invalid Google credential', code: 'INVALID_GOOGLE_TOKEN' }),
        });
      return r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: F.clientToken, client: F.client }),
      });
    });
    await page.goto(`${APP}/authentication/register?step=options`);
    await page.locator('#gsi-btn').waitFor();
    await page.goto(`${APP}/authentication/login?redirect=%2Fuser%2Fuser-wishlist`);
    await page.locator('#gsi-btn').waitFor();
    const gis = await page.evaluate(() => ({ client: window.__gsi?.client_id, opts: window.__gsiOptions }));
    assert(gis.client === 'e2e-client-id.apps.googleusercontent.com', `client id ${gis.client}`);
    assert(gis.opts?.locale === 'fr' && gis.opts?.text === 'continue_with', 'button options');
    await page.locator('#gsi-btn').click();
    await visible(page, 'La connexion avec Google a échoué');
    await page.locator('#gsi-btn').click();
    await page.waitForURL(`${APP}/user/user-wishlist`, { timeout: 10_000 });
    await visible(page, 'Connexion réussie avec Google');
    assert(bodies.every((b) => b.credential === 'header.payload.signature'), 'credential sent');
    assert((await page.evaluate(() => localStorage.getItem('jwt_token'))) === F.clientToken, 'session stored (jwt_token)');
    const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('auth_client')));
    assert(stored.clientId === F.clientId && stored._id === F.clientId, 'auth_client stored');
  },
  { expectHttp: [{ status: 401, path: '/api/client/auth/google' }] },
);

await flow('google: the vehicle page sign-in sheet uses the same button and resumes the booking', async (page, context) => {
  await context.route('https://accounts.google.com/gsi/client', (r) =>
    r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_GSI }),
  );
  await context.route('**/api/client/auth/google', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ token: F.clientToken, client: F.client }) }),
  );
  const d = (n) => {
    const x = new Date();
    x.setHours(12, 0, 0, 0);
    x.setDate(x.getDate() + n);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const qs = new URLSearchParams({ city: 'Marrakech', type: 'car', startDate: d(90), returnDate: d(93), pickupTime: '10:00', returnTime: '10:00' });
  await page.goto(`${APP}/listings/listing-grid?${qs}`);
  await page.getByRole('link', { name: /^Voir Dacia Jogger/ }).click();
  await page.waitForURL(/listing-details/);
  await page.getByRole('button', { name: /Réserver/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Continuer/ }).click();
  await page.getByRole('dialog', { name: /Connectez-vous pour réserver/ }).locator('#gsi-btn').click();
  await page.waitForURL(/booking-detail/, { timeout: 20_000 });
});

await flow('google: script blocked → mockup button explains', async (page, context) => {
  await context.route('https://accounts.google.com/gsi/client', (r) => r.abort());
  await page.goto(`${APP}/authentication/login`);
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await visible(page, 'La connexion avec Google est indisponible pour le moment');
}, { ignoreConsole: [/ERR_FAILED/] });

/* ── P10: heads (http) ─────────────────────────────────────────────────── */

const HEADS = [
  [
    '/',
    {
      title: 'Location voiture Maroc\u00a0: agences vérifiées, motos et expériences · Cardnd',
      canonical: '/',
      ld: ['Organization', 'WebSite'],
    },
  ],
  [
    '/location-voiture/marrakech',
    {
      title: 'Location de voiture à Marrakech\u00a0: agences vérifiées, prix total affiché · Cardnd',
      canonical: '/location-voiture/marrakech',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture/marrakech', en: '/en/car-rental/marrakech' },
    },
  ],
  [
    '/en/car-rental/tangier',
    {
      title: 'Car rental in Tangier: verified agencies, total price shown · Cardnd',
      canonical: '/en/car-rental/tangier',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture/tanger', en: '/en/car-rental/tangier' },
      lang: 'en',
    },
  ],
  /* National hub, airport, city × category and new city pages (Decision 114). */
  [
    '/location-voiture-maroc',
    {
      title: 'Location voiture Maroc\u00a0: villes, aéroports, agences vérifiées · Cardnd',
      canonical: '/location-voiture-maroc',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture-maroc', en: '/en/car-rental/morocco' },
    },
  ],
  [
    '/location-voiture/marrakech/aeroport-menara',
    {
      title: 'Location voiture aéroport Marrakech-Ménara (RAK)\u00a0: agences vérifiées · Cardnd',
      canonical: '/location-voiture/marrakech/aeroport-menara',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture/marrakech/aeroport-menara', en: '/en/car-rental/marrakech/airport' },
    },
  ],
  [
    '/en/car-rental/casablanca/automatic',
    {
      title: 'Automatic car rental in Casablanca: verified agencies · Cardnd',
      canonical: '/en/car-rental/casablanca/automatic',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture/casablanca/automatique', en: '/en/car-rental/casablanca/automatic' },
      lang: 'en',
    },
  ],
  [
    '/location-voiture/kenitra',
    {
      title: 'Location de voiture à Kénitra\u00a0: agences vérifiées, prix total affiché · Cardnd',
      canonical: '/location-voiture/kenitra',
      ld: ['BreadcrumbList', 'FAQPage'],
      hreflang: { fr: '/location-voiture/kenitra', en: '/en/car-rental/kenitra' },
    },
  ],
  ['/location-voiture/marrakech/aeroport', { title: 'Page introuvable · Cardnd', noindex: true }],
  ['/location-voiture/paris', { title: 'Page introuvable · Cardnd', noindex: true }],
  ['/pages/aboutUs', { title: 'À propos de Cardnd · Cardnd', canonical: '/pages/aboutUs', ld: ['BreadcrumbList'] }],
  ['/pages/faq', { title: 'Questions fréquentes · Cardnd', canonical: '/pages/faq', ld: ['FAQPage'] }],
  ['/pages/privacy-policy', { title: 'Politique de confidentialité · Cardnd', canonical: '/pages/privacy-policy' }],
  ['/pages/terms-condition', { title: 'Conditions générales · Cardnd', canonical: '/pages/terms-condition' }],
  ['/contact-us', { title: 'Contact et assistance · Cardnd', canonical: '/contact-us' }],
  // Not indexed while it has no post (Decision 114): the local backend serves none; the demo data has some.
  ['/blog', { title: 'Le journal Cardnd · Cardnd', canonical: '/blog', noindex: true }],
  ['/blog/blog-details/inconnu', { title: 'Article introuvable · Cardnd', noindex: true }],
  [
    '/pages/agency/Atlas%20Cars%20Marrakech',
    { title: 'Atlas Cars Marrakech · location à Marrakech · Cardnd', canonical: '/pages/agency/Atlas%20Cars%20Marrakech', ld: ['AutoRental', 'BreadcrumbList'] },
  ],
  ['/authentication/login', { title: 'Se connecter · Cardnd', canonical: '/authentication/login', noindex: true }],
  ['/authentication/register', { title: 'Créer un compte · Cardnd', noindex: true }],
  ['/authentication/forgot-password', { title: 'Mot de passe oublié · Cardnd', noindex: true }],
  ['/authentication/reset-password', { title: 'Nouveau mot de passe · Cardnd', noindex: true }],
  ['/user/user-messages', { title: 'Messages · Cardnd', noindex: true }],
  ['/une-page-qui-n-existe-pas', { title: 'Page introuvable · Cardnd', noindex: true }],
];

async function checkHeads(page, base, { mock = false } = {}) {
  const heads = HEADS.map(([url, want]) =>
    // The demo agency is reached by its slug.
    mock && url.startsWith('/pages/agency/')
      ? ['/pages/agency/atlas-cars-marrakech', { ...want, canonical: '/pages/agency/atlas-cars-marrakech' }]
      : mock && url === '/blog'
        ? [url, { ...want, noindex: false, ready: 'main a[href^="/blog/blog-details/"]' }]
        : [url, want],
  );
  for (const [url, want] of heads) {
    await page.goto(`${base}${url}`);
    // Wait for <Seo>: it removes the static head of index.html (`data-static-head`, Decision 109), then renders its own.
    await page
      .waitForFunction(
        (t) =>
          !document.querySelector('[data-static-head]') &&
          document.querySelector('meta[property="og:title"]')?.getAttribute('content') === t,
        want.title,
        { timeout: 10_000 },
      )
      .catch(() => {});
    // Pages whose head follows their data (the blog's noindex) are read once the data is shown.
    if (want.ready) await page.locator(want.ready).first().waitFor();
    const head = await page.evaluate(() => ({
      title: document.title,
      descriptions: [...document.querySelectorAll('meta[name="description"]')].map((m) => m.content),
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null,
      alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(
        (l) => `${l.getAttribute('hreflang')} ${l.getAttribute('href')}`,
      ),
      lang: document.documentElement.lang,
      stored: localStorage.getItem('cardnd.lang'),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')]
        .flatMap((s) => [JSON.parse(s.textContent)].flat())
        .map((o) => o['@type']),
    }));
    const where = `${url}: ${JSON.stringify(head)}`;
    assert(head.title === want.title, `title ${where}`);
    assert(head.descriptions.length === 1 && head.descriptions[0].length > 20, `one description ${where}`);
    if (want.canonical) assert(head.canonical === `https://cardnd.com${want.canonical}`, `canonical ${where}`);
    assert(!!want.noindex === (head.robots === 'noindex, nofollow'), `robots ${where}`);
    for (const t of want.ld ?? []) assert(head.ld.includes(t), `JSON-LD ${t} ${where}`);
    // Reciprocal hreflang on the landing pages only (Decision 112); an /en/ URL never stores the language.
    const o = 'https://cardnd.com';
    const alt = want.hreflang
      ? [`fr ${o}${want.hreflang.fr}`, `en ${o}${want.hreflang.en}`, `x-default ${o}${want.hreflang.fr}`]
      : [];
    assert(JSON.stringify(head.alternates) === JSON.stringify(alt), `hreflang ${where}`);
    assert(head.lang === (want.lang ?? 'fr'), `html lang ${where}`);
    assert(head.stored !== '"en"', `language not stored ${where}`);
  }
}

await flow('seo: titles, canonical, robots and JSON-LD (http)', async (page) => {
  await checkHeads(page, APP);
  const robots = await (await page.request.get(`${APP}/robots.txt`)).text();
  assert(/Disallow: \/user\//.test(robots) && /Sitemap: https:\/\/cardnd\.com\/sitemap\.xml/.test(robots), 'robots.txt');
  const sitemap = await (await page.request.get(`${APP}/sitemap.xml`)).text();
  assert(sitemap.includes('<loc>https://cardnd.com/location-voiture-maroc</loc>'), 'static sitemap: hub');
  assert(sitemap.includes('hreflang="en" href="https://cardnd.com/en/car-rental/marrakech/airport"'), 'sitemap hreflang');
  assert(!sitemap.includes('/listings/listing-grid/suv-44'), 'static sitemap: no old category URL');
}, { expectHttp: [{ status: 404 }] });

await flow('seo: landing pages show live numbers and mark up their cars (http)', async (page) => {
  // «N voitures · N agences vérifiées · dès X / jour» and an ItemList of the cars shown; no Product/AggregateOffer
  // (a landing page lists cars, it is not one product: Decision 115).
  for (const url of ['/location-voiture-maroc', '/location-voiture/marrakech']) {
    await page.goto(`${APP}${url}`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    const stats = page.getByText(/^\d+ voitures? · /);
    await stats.waitFor();
    const text = (await stats.textContent()) ?? '';
    assert(/^(\d+) voitures? · (?:\d+ agences? vérifiées? · )?dès (\d[\d\u202f\u00a0 ]*?)\s?MAD/.test(text), `stats ${url}: ${text}`);
    // The cars shown are links to their pages, and the ItemList names exactly those links.
    await page.locator('main article a[href^="/listings/listing-details/"]').first().waitFor();
    const ld = await page.evaluate(() =>
      [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => [JSON.parse(s.textContent)].flat()),
    );
    assert(!ld.some((o) => o['@type'] === 'Product' || JSON.stringify(o).includes('AggregateOffer')), `no offer markup ${url}`);
    const list = ld.find((o) => o['@type'] === 'ItemList');
    assert(list && list.numberOfItems === list.itemListElement.length, `ItemList ${url}: ${JSON.stringify(list)}`);
    const shown = await page.$$eval('main article a[href^="/listings/listing-details/"]', (as) =>
      as.map((a) => new URL(a.href).pathname),
    );
    for (const item of list.itemListElement)
      assert(shown.includes(new URL(item.url).pathname), `ItemList ${url}: ${item.url} is not a card of the page`);
  }
  // Old sitemap category URL, bare → the Marrakech category page (client redirect).
  await page.goto(`${APP}/listings/listing-grid/economy`);
  await page.waitForURL(/\/location-voiture\/marrakech\/economique$/);
  await page.getByRole('heading', { level: 1, name: /Location de voiture économique à Marrakech/ }).waitFor();
});

/* ── Mock mode ─────────────────────────────────────────────────────────── */

await flow(
  'mock: messages poll without a socket, send to support, reply',
  async (page) => {
    await page.goto(`${MOCK}/user/user-messages?thread=support`);
    await page.getByLabel('Votre message').fill('Bonjour depuis la démo');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await visible(page, 'Bonjour depuis la démo');
    await page.getByRole('status', { name: 'En train d’écrire' }).waitFor({ timeout: 5000 });
    await visible(page, 'Merci, un conseiller vous répond', 10_000);
  },
  { base: MOCK },
);

await flow(
  'mock: Google (no client id) signs in the demo user; Arabic hidden',
  async (page) => {
    await page.goto(`${MOCK}/authentication/login?as=guest`);
    await page.getByRole('button', { name: 'Continuer avec Google' }).click();
    await visible(page, 'Connexion réussie avec Google');
    await page.waitForURL(`${MOCK}/`);
    await page.getByRole('button', { name: 'Langue et devise' }).click();
    await page.getByRole('radio', { name: /English/ }).waitFor();
    assert((await page.getByRole('radio', { name: /العربية/ }).count()) === 0, 'Arabic offered');
  },
  { base: MOCK },
);

await flow(
  'mock: newsletter and heads',
  async (page) => {
    await page.goto(`${MOCK}/`);
    const footer = page.locator('footer');
    await footer.getByLabel('Votre e-mail').fill('demo@example.com');
    await footer.getByRole('button', { name: 'S’inscrire' }).click();
    await visible(page, 'Merci ! Vous recevrez nos offres');
    await checkHeads(page, MOCK, { mock: true });
  },
  { base: MOCK },
);

await browser.close();
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} flows passed`);
process.exit(failed.length ? 1 : 0);
