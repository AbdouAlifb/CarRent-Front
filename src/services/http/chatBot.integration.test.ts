/**
 * Support thread, bot flow and the other platform calls (P7, P8, P11) with a NEW client (a clean slate:
 * no support conversation yet), against the local backend. Skipped unless LOCAL_API_URL is set.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { SUPPORT_DRAFT_ID, type Thread } from '../domain';
import { createChatLive, type ChatEvent, type ChatLive } from '../realtime/chatSocket';
import { LOCAL_API_URL, makeApi, must } from './__integration__/setup';

function waitFor<T extends ChatEvent>(live: ChatLive, test: (e: ChatEvent) => e is T, ms = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error('no live event in time'));
    }, ms);
    const off = live.subscribe((e) => {
      if (!test(e)) return;
      clearTimeout(timer);
      off();
      resolve(e);
    });
  });
}
const botMessage =
  (threadId: string) =>
  (e: ChatEvent): e is Extract<ChatEvent, { type: 'message' }> =>
    e.type === 'message' && e.threadId === threadId && e.author === 'bot';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!LOCAL_API_URL)('support bot, Google and consent (local backend)', () => {
  let api: Api;
  let live: ChatLive;
  const email = `chat.${Date.now()}@example.com`;
  const supportOf = async (id?: string): Promise<Thread> =>
    must(
      (await api.messages.threads()).find((t) => (id ? t.id === id : t.kind === 'support')),
      'support thread',
    );

  beforeAll(async () => {
    api = makeApi();
    const user = await api.auth.register({ name: 'Chat Test', email, password: 'Motdepasse1', marketing: false });
    live = createChatLive({ url: LOCAL_API_URL });
    const connected = waitFor(live, (e): e is Extract<ChatEvent, { type: 'status' }> => e.type === 'status' && e.live);
    live.start({ userId: user.id, token: must(localStorage.getItem('jwt_token'), 'token') });
    await connected;
  });
  afterAll(() => live?.stop());

  it('lists a draft support thread without creating anything', async () => {
    const support = await supportOf();
    expect(support).toMatchObject({ id: SUPPORT_DRAFT_ID, draft: true, messages: [] });
    const token = must(localStorage.getItem('jwt_token'), 'token');
    const res = await fetch(`${LOCAL_API_URL}/api/conversations/my?channel=all`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(await res.json()).toEqual([]);
    await api.messages.markRead(SUPPORT_DRAFT_ID); // no-op
  });

  it('walks the bot live: topic, answer, satisfaction, rating, resolved', async () => {
    const token = must(localStorage.getItem('jwt_token'), 'token');
    // Opened on another device (the mobile app opens it on display): the bot greets with its topics.
    await fetch(`${LOCAL_API_URL}/api/conversations`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    let support = await supportOf();
    expect(support.state).toBe('bot');
    expect(support.draft).toBeFalsy();
    expect(support.quickReplies).toContain('Paiement');
    live.join(support.id);
    await pause(400);

    const prompt = waitFor(live, botMessage(support.id));
    await api.messages.send(support.id, 'Paiement');
    expect((await prompt).message.text).toContain('Paiement');

    support = await supportOf(support.id);
    const question = must(support.quickReplies?.find((q) => /sécurisé/.test(q)), 'payment sub-topic');
    const answer = waitFor(live, botMessage(support.id));
    await api.messages.send(support.id, question);
    expect((await answer).message.text).toMatch(/sécurisés/);

    support = await supportOf(support.id);
    expect(support.quickReplies).toEqual(['Oui, merci', 'Non, je veux parler à un agent']);
    const rating = waitFor(live, botMessage(support.id));
    await api.messages.send(support.id, 'Oui, merci');
    expect((await rating).message.text).toBe('Comment évaluez-vous cette assistance ?');
    support = await supportOf(support.id);
    expect(support).toMatchObject({ state: 'bot', ratingPrompt: true, quickReplies: ['1', '2', '3', '4', '5'] });

    const closed = waitFor(live, (e): e is Extract<ChatEvent, { type: 'conversation' }> => e.type === 'conversation');
    await api.messages.send(support.id, '5');
    await closed;
    support = await supportOf(support.id);
    expect(support).toMatchObject({ state: 'resolved', rated: true });
    await expect(api.chat.rate(support.id, 4)).rejects.toMatchObject({ message: 'Cette conversation a déjà été évaluée.' });
    // The resolved thread stays listed (rating, «Nouvelle conversation»), no draft beside it.
    const threads = await api.messages.threads();
    expect(threads.filter((t) => t.kind === 'support')).toHaveLength(1);
  });

  it('creates the support conversation with the first message, which goes to a person', async () => {
    const resolved = await supportOf();
    const first = await api.messages.send(SUPPORT_DRAFT_ID, 'Bonjour, une autre question.');
    const id = must(first.threadId, 'created thread id');
    expect(id).not.toBe(resolved.id);
    const fresh = await supportOf(id);
    expect(fresh.state).toBe('open');
    expect(fresh.messages.at(-1)).toMatchObject({ from: 'me', text: 'Bonjour, une autre question.' });
    // The bot greeted, then handed over to an agent.
    expect(fresh.messages.some((m) => /agent va prendre en charge/.test(m.text))).toBe(true);
  });

  it('answers Google sign-in errors in French', async () => {
    await expect(api.auth.google('')).rejects.toMatchObject({ code: 'unavailable' });
    await expect(api.auth.google('not-a-google-token')).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'La connexion avec Google a échoué : réessayez, ou utilisez votre e-mail.',
    });
  });

  it('records the marketing consent', async () => {
    expect((await api.auth.session())?.marketingConsent).toBe(false);
    await api.marketing.accept();
    expect((await api.auth.session())?.marketingConsent).toBe(true);
  });

  it('subscribes to the newsletter, a duplicate counting as success', async () => {
    const address = `news.${Date.now()}@example.com`;
    await api.newsletter.subscribe(address);
    await api.newsletter.subscribe(address);
  });
});
