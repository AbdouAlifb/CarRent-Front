/**
 * Contact form, http side (P14, API-CNT-4) against a scripted fetch: exactly the legacy body of
 * `POST /api/send-email`, the «[URGENT] » and «Téléphone: » rules, and French errors.
 */
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import type { ContactMessage } from '../domain';
import { createHttpApi } from './createHttpApi';
import { contactBody } from './mappers/content';

const MSG: ContactMessage = {
  name: 'Salma Idrissi',
  email: 'salma@example.com',
  phone: '',
  subject: 'Problème de paiement',
  message: 'Ma carte a été refusée.',
  urgent: false,
};

function backend(status: number, body: unknown) {
  const calls: { method: string; url: string; json: unknown; auth: string | null }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({
      method: init?.method ?? 'GET',
      url: String(input),
      json: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: headers.Authorization ?? null,
    });
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { calls, api: createHttpApi({ baseUrl: 'http://api.test', fetchImpl }) };
}

describe('contactBody (legacy contact.tsx:254-267)', () => {
  it('sends the four legacy fields only', () => {
    expect(contactBody(MSG)).toEqual({
      name: 'Salma Idrissi',
      email: 'salma@example.com',
      subject: 'Problème de paiement',
      message: 'Ma carte a été refusée.',
    });
  });
  it('prefixes an urgent subject and puts the phone first in the message', () => {
    expect(contactBody({ ...MSG, urgent: true, phone: ' +212 600 000 000 ' })).toEqual({
      name: 'Salma Idrissi',
      email: 'salma@example.com',
      subject: '[URGENT] Problème de paiement',
      message: 'Téléphone: +212 600 000 000\n\nMa carte a été refusée.',
    });
  });
  it('falls back to «Message» for an empty subject, as the legacy form did', () => {
    expect(contactBody({ ...MSG, subject: '', urgent: true }).subject).toBe('[URGENT] Message');
  });
});

describe('contact.send (http)', () => {
  it('posts the legacy body to /api/send-email without a token', async () => {
    const { calls, api } = backend(200, { message: 'Message reçu. Un accusé de réception vous a été envoyé par e-mail.' });
    await api.contact.send({ ...MSG, urgent: true, phone: '0600000000' });
    expect(calls).toEqual([
      {
        method: 'POST',
        url: 'http://api.test/api/send-email',
        auth: null,
        json: {
          name: 'Salma Idrissi',
          email: 'salma@example.com',
          subject: '[URGENT] Problème de paiement',
          message: 'Téléphone: 0600000000\n\nMa carte a été refusée.',
        },
      },
    ]);
  });

  it('turns the 400 and server failures into French messages', async () => {
    const missing = backend(400, { message: 'Champs requis manquants.' });
    const e400 = await missing.api.contact.send(MSG).catch((e: unknown) => e);
    expect(e400).toBeInstanceOf(ApiError);
    expect(e400).toMatchObject({ code: 'invalid', message: expect.stringMatching(/^Remplissez le nom/) });

    const down = backend(502, { error: 'Bad gateway' });
    await expect(down.api.contact.send(MSG)).rejects.toMatchObject({
      code: 'unavailable',
      message: 'Échec de l’envoi du message. Réessayez dans un instant.',
    });
  });
});
