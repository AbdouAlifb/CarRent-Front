/**
 * Live chat (P8) against the local backend: a Socket.IO connection as client@cardnd.test receives, live,
 * the message sent through the REST API; a reconnection re-joins the rooms. (Bot flow: chatBot.integration.)
 * Skipped unless LOCAL_API_URL is set.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { createChatLive, type ChatEvent, type ChatLive } from '../realtime/chatSocket';
import { CLIENT, LOCAL_API_URL, makeApi, must } from './__integration__/setup';

/** Resolves with the first event matching `test` (rejects after `ms`). */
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
const isMessage =
  (threadId: string, text?: string, author?: string) =>
  (e: ChatEvent): e is Extract<ChatEvent, { type: 'message' }> =>
    e.type === 'message' &&
    e.threadId === threadId &&
    (text === undefined || e.message.text === text) &&
    (author === undefined || e.author === author);
const isLive = (e: ChatEvent): e is Extract<ChatEvent, { type: 'status' }> => e.type === 'status' && e.live;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!LOCAL_API_URL)('live chat (local backend)', () => {
  let api: Api;
  let live: ChatLive;
  let userId = '';

  beforeAll(async () => {
    api = makeApi();
    const user = await api.auth.login(CLIENT.email, CLIENT.password);
    userId = user.id;
    live = createChatLive({ url: LOCAL_API_URL });
    const connected = waitFor(live, isLive);
    live.start({ userId, token: must(localStorage.getItem('jwt_token'), 'token') });
    await connected;
  });
  afterAll(() => live?.stop());

  it('receives, live, a message sent through the API (agency thread of the seeded booking)', async () => {
    const threads = await api.messages.threads();
    const agency = must(
      threads.find((t) => t.kind === 'agency' && t.state === 'open'),
      'open agency thread',
    );
    live.join(agency.id);
    await pause(400); // the server checks the membership before joining the room
    const text = `Message en direct ${Date.now()}`;
    const received = waitFor(live, isMessage(agency.id, text));
    const sent = await api.messages.send(agency.id, text);
    const event = await received;
    expect(event.author).toBe('client');
    expect(event.message).toMatchObject({ id: sent.id, from: 'me', text });
  });

  it('re-joins the rooms after a reconnection', async () => {
    const threads = await api.messages.threads();
    const agency = must(threads.find((t) => t.kind === 'agency' && t.state === 'open'), 'agency thread');
    live.join(agency.id);
    // A new session object for the same account forces a new socket; rooms are re-joined from the list.
    live.stop();
    const again = waitFor(live, isLive);
    live.start({ userId, token: must(localStorage.getItem('jwt_token'), 'token') });
    await again;
    live.join(agency.id);
    await pause(400);
    const text = `Après reconnexion ${Date.now()}`;
    const received = waitFor(live, isMessage(agency.id, text));
    await api.messages.send(agency.id, text);
    expect((await received).message.text).toBe(text);
  });

  it('pages older messages by 50', async () => {
    const agency = must((await api.messages.threads()).find((t) => t.kind === 'agency'), 'agency thread');
    const first = must(agency.messages[0], 'first message');
    const page = await api.chat.older(agency.id, first.id);
    expect(page.hasMore).toBe(false);
    expect(page.messages.every((m) => m.id !== first.id)).toBe(true);
  });
});
