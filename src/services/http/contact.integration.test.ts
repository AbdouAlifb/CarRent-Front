/**
 * Contact form against the local backend (P14, API-CNT-4): `POST /api/send-email`. Skipped unless LOCAL_API_URL
 * is set (`LOCAL_API_URL=http://127.0.0.1:5055 BACKEND_DIR=… npm run test:api`).
 *
 * What the backend does (contactController.sendEmail): it checks that name, email, subject and message are
 * present (400 «Champs requis manquants.»), answers 200 «Message reçu…» at once, then queues two e-mails through
 * Resend (support inbox + acknowledgement). Locally the Resend key is a dummy: both sends fail AFTER the answer
 * and are only logged («[contact] internal mail fail»). So a 200 means «received by the server», never
 * «delivered»; the app says «Message reçu» and these tests assert nothing about delivery.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import type { ContactMessage } from '../domain';
import { assertLocal, installBrowserStorage, LOCAL_API_URL } from './__integration__/setup';
import { createHttpApi } from './createHttpApi';

const BACKEND_DIR =
  [process.env.BACKEND_DIR, path.resolve(process.cwd(), '../CarRent-back'), path.resolve(process.cwd(), '../backend')].find(
    (d): d is string => !!d && fs.existsSync(path.join(d, 'package.json')),
  ) ?? '';

interface Exchange {
  method: string;
  url: string;
  body: unknown;
  status: number;
  answer: unknown;
}

/** The real http Api on the local backend, recording each request body and the raw answer. */
function recordingApi() {
  assertLocal(LOCAL_API_URL);
  installBrowserStorage();
  const log: Exchange[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await fetch(input, init);
    log.push({
      method: init?.method ?? 'GET',
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      status: res.status,
      answer: await res.clone().json().catch(() => null),
    });
    return res;
  }) as typeof fetch;
  return { log, api: createHttpApi({ baseUrl: LOCAL_API_URL, fetchImpl, timeoutMs: 30_000 }) };
}

const message = (over: Partial<ContactMessage> = {}): ContactMessage => ({
  name: 'Test P14',
  email: `p14.contact.${Date.now()}@cardnd.test`,
  phone: '',
  subject: 'Problème de paiement',
  message: 'Message de test du formulaire de contact (P14).',
  urgent: false,
  ...over,
});

describe.skipIf(!LOCAL_API_URL)('contact form (local backend)', () => {
  it('posts the legacy body; the server answers 200 «Message reçu» before sending', async () => {
    const { log, api } = recordingApi();
    const m = message({ urgent: true, phone: '+212 600 000 000' });
    await api.contact.send(m);
    expect(log).toHaveLength(1);
    expect(log[0]).toEqual({
      method: 'POST',
      url: `${LOCAL_API_URL}/api/send-email`,
      body: {
        name: 'Test P14',
        email: m.email,
        subject: '[URGENT] Problème de paiement',
        message: 'Téléphone: +212 600 000 000\n\nMessage de test du formulaire de contact (P14).',
      },
      status: 200,
      answer: { message: 'Message reçu. Un accusé de réception vous a été envoyé par e-mail.' },
    });
  });

  it('a plain message: no prefix, same answer', async () => {
    const { log, api } = recordingApi();
    await api.contact.send(message());
    expect(log[0]?.body).toMatchObject({ subject: 'Problème de paiement', message: 'Message de test du formulaire de contact (P14).' });
    expect(log[0]?.status).toBe(200);
  });

  it('a missing field → 400 «Champs requis manquants.», shown in French', async () => {
    const { log, api } = recordingApi();
    const e = await api.contact.send(message({ message: '' })).catch((x: unknown) => x);
    expect(log[0]).toMatchObject({ status: 400, answer: { message: 'Champs requis manquants.' } });
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({
      code: 'invalid',
      message: 'Remplissez le nom, l’e-mail, le sujet et le message, puis réessayez.',
      details: { status: 400 },
    });
  });

  it.skipIf(!BACKEND_DIR)('what the support inbox gets: the backend template on the same body', async () => {
    // The backend's own template (utiles/email/templates/contactMessageFR.js), fed the body the app posts.
    const req = createRequire(path.join(BACKEND_DIR, 'package.json'));
    const { renderContactInternalFR } = req('./utiles/email/templates/contactMessageFR.js') as {
      renderContactInternalFR(x: Record<string, unknown>): { subject: string; html: string };
    };
    const { log, api } = recordingApi();
    await api.contact.send(message({ urgent: true, phone: '0600000000' }));
    const mail = renderContactInternalFR(log[0]?.body as Record<string, unknown>);
    expect(mail.subject).toBe('Nouveau message de contact — Test P14 ([URGENT] Problème de paiement)');
    // The phone travels inside the message (legacy), not in the template's `tel` line.
    expect(mail.html).toContain('Téléphone: 0600000000');
    expect(mail.html).not.toContain('<strong>Téléphone :</strong>');
  });
});
