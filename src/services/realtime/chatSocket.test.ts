import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Thread } from '../domain';
import { createChatLive, type ChatEvent, type SocketFactory, type SocketLike, type SocketOptions } from './chatSocket';
import { applyLiveMessage } from './useChatLive';

// The real factory loads socket.io-client on the first connection (not in the entry chunk).
const io = vi.hoisted(() => vi.fn());
vi.mock('socket.io-client', () => ({ io }));

/** In-memory stand-in for a socket.io-client Socket: records emits, lets the test fire server events. */
class FakeSocket implements SocketLike {
  emitted: [string, unknown][] = [];
  handlers = new Map<string, ((payload: unknown) => void)[]>();
  disconnected = false;
  constructor(
    readonly url: string,
    readonly options: SocketOptions,
  ) {}
  on(event: string, listener: (...args: never[]) => void) {
    const list = this.handlers.get(event) ?? [];
    list.push(listener as unknown as (payload: unknown) => void);
    this.handlers.set(event, list);
    return this;
  }
  emit(event: string, payload?: unknown) {
    this.emitted.push([event, payload]);
    return this;
  }
  disconnect() {
    this.disconnected = true;
    this.fire('disconnect');
    return this;
  }
  fire(event: string, payload?: unknown) {
    for (const h of this.handlers.get(event) ?? []) h(payload);
  }
  joins() {
    return this.emitted.filter(([e]) => e === 'chat:join').map(([, p]) => (p as { conversationId: string }).conversationId);
  }
}

function at(list: FakeSocket[], i: number): FakeSocket {
  const s = list[i];
  if (!s) throw new Error(`no socket #${i}`);
  return s;
}

function setup() {
  const sockets: FakeSocket[] = [];
  const factory: SocketFactory = (url, options) => {
    const s = new FakeSocket(url, options);
    sockets.push(s);
    return s;
  };
  const live = createChatLive({ url: 'http://api.test', factory, typingIdleMs: 2000, typingTtlMs: 6000 });
  const events: ChatEvent[] = [];
  live.subscribe((e) => events.push(e));
  return { live, sockets, events };
}

const msg = (over: Record<string, unknown> = {}) => ({
  _id: 'm1',
  conversation: 'c1',
  senderModel: 'user',
  content: 'Bonjour, je regarde votre réservation.',
  contentType: 'text',
  createdAt: '2026-11-01T10:15:00.000Z',
  ...over,
});

describe('chat socket (P8)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('connects once per session with the token, registers and joins rooms on connect', () => {
    const { live, sockets } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    live.start({ userId: 'u1', token: 'jwt-1' });
    expect(sockets).toHaveLength(1);
    const s = at(sockets, 0);
    expect(s.url).toBe('http://api.test');
    expect(s.options).toMatchObject({ path: '/socket.io', auth: { token: 'jwt-1' } });
    live.join('c1');
    expect(s.joins()).toEqual([]); // not connected yet: remembered
    s.fire('connect');
    expect(s.emitted[0]?.[0]).toBe('register');
    expect(s.joins()).toEqual(['c1']);
    expect(live.isLive()).toBe(true);
    live.join('c2');
    live.join('c2');
    expect(s.joins()).toEqual(['c1', 'c2']);
  });

  it('re-joins every room after a reconnection and reports the status', () => {
    const { live, sockets, events } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    const s = at(sockets, 0);
    live.join('c1');
    live.join('c2');
    s.fire('connect');
    s.fire('disconnect');
    expect(live.isLive()).toBe(false);
    s.emitted = [];
    s.fire('connect');
    expect(s.emitted.map(([e]) => e)).toEqual(['register', 'chat:join', 'chat:join']);
    expect(s.joins()).toEqual(['c1', 'c2']);
    expect(events.filter((e) => e.type === 'status')).toEqual([
      { type: 'status', live: true },
      { type: 'status', live: false },
      { type: 'status', live: true },
    ]);
  });

  it('is rebuilt for another session and closed at logout', () => {
    const { live, sockets } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    live.join('c1');
    at(sockets, 0).fire('connect');
    live.start({ userId: 'u2', token: 'jwt-2' });
    expect(at(sockets, 0).disconnected).toBe(true);
    expect(at(sockets, 1).options.auth.token).toBe('jwt-2');
    expect(live.rooms()).toEqual([]); // the other account's rooms are forgotten
    // Events of the old socket are ignored.
    const seen: ChatEvent[] = [];
    live.subscribe((e) => seen.push(e));
    at(sockets, 0).fire('chat:new_message', { message: msg(), conversationId: 'c1' });
    expect(seen).toEqual([]);
    live.stop();
    expect(at(sockets, 1).disconnected).toBe(true);
    expect(live.isLive()).toBe(false);
  });

  it('does not count an unauthenticated socket as live', () => {
    const { live, sockets } = setup();
    live.start({ userId: 'u1', token: 'expired' });
    live.join('c1');
    at(sockets, 0).fire('connect');
    expect(live.isLive()).toBe(true);
    at(sockets, 0).fire('chat:join_denied', { conversationId: 'c1', reason: 'unauthenticated' });
    expect(live.isLive()).toBe(false);
  });

  it('maps messages to the domain and classifies their author', () => {
    const { live, sockets, events } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    const s = at(sockets, 0);
    s.fire('connect');
    s.fire('chat:new_message', { message: msg(), conversationId: 'c1' });
    s.fire('chat:new_message', {
      message: msg({ _id: 'm2', senderModel: 'system', contentType: 'bot_prompt', content: 'Choisissez un sujet :' }),
      conversationId: 'c1',
    });
    s.fire('chat:new_message', { message: msg({ _id: 'm3', senderModel: 'client', content: 'Merci' }) });
    s.fire('chat:new_message', { message: { nope: true }, conversationId: 'c1' });
    const messages = events.filter((e) => e.type === 'message');
    expect(messages).toHaveLength(3);
    expect(messages[0]).toMatchObject({ threadId: 'c1', author: 'person', message: { id: 'm1', from: 'them' } });
    expect(messages[1]).toMatchObject({ author: 'bot' });
    expect(messages[2]).toMatchObject({ threadId: 'c1', author: 'client', message: { from: 'me', text: 'Merci' } });
  });

  it('tracks the other side typing, ignores its own and expires', () => {
    const { live, sockets } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    const s = at(sockets, 0);
    s.fire('connect');
    s.fire('chat:typing', { conversationId: 'c1', userId: 'u1', isTyping: true });
    expect(live.isTyping('c1')).toBe(false);
    s.fire('chat:typing', { conversationId: 'c1', userId: 'agent', isTyping: true });
    expect(live.isTyping('c1')).toBe(true);
    s.fire('chat:typing', { conversationId: 'c1', userId: 'agent', isTyping: false });
    expect(live.isTyping('c1')).toBe(false);
    s.fire('chat:typing', { conversationId: 'c1', userId: 'agent', isTyping: true });
    vi.advanceTimersByTime(6001);
    expect(live.isTyping('c1')).toBe(false);
  });

  it('sends typing start once, then stop after 2 s idle (joined rooms only)', () => {
    const { live, sockets } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    const s = at(sockets, 0);
    s.fire('connect');
    live.typing('c9');
    expect(s.emitted.some(([e]) => e === 'chat:typing_start')).toBe(false);
    live.join('c1');
    live.typing('c1');
    live.typing('c1');
    vi.advanceTimersByTime(1500);
    live.typing('c1');
    expect(s.emitted.filter(([e]) => e === 'chat:typing_start')).toHaveLength(1);
    vi.advanceTimersByTime(2001);
    expect(s.emitted.filter(([e]) => e === 'chat:typing_stop')).toEqual([['chat:typing_stop', { conversationId: 'c1' }]]);
  });

  it('forwards conversation, bot-choice and new-conversation events', () => {
    const { live, sockets, events } = setup();
    live.start({ userId: 'u1', token: 'jwt-1' });
    const s = at(sockets, 0);
    s.fire('connect');
    s.fire('chat:conversation_updated', { conversation: { _id: 'c1', status: 'resolved' } });
    s.fire('chat:message_updated', { message: msg(), conversationId: 'c1' });
    s.fire('chat:new_conversation', { conversation: { _id: 'c2' } });
    expect(events.filter((e) => e.type !== 'status').map((e) => e.type)).toEqual([
      'conversation',
      'messageUpdated',
      'newConversation',
    ]);
  });
});

describe('live message → cached threads', () => {
  const thread = (over: Partial<Thread> = {}): Thread => ({
    id: 'c1',
    kind: 'support',
    name: 'Support Cardnd',
    subtitle: 'Assistance Cardnd',
    initials: 'C',
    unread: false,
    unreadCount: 0,
    time: '09:00',
    messages: [{ id: 'm0', from: 'me', text: 'Bonjour', time: '09:00' }],
    ...over,
  });
  const event = (over: Partial<Extract<ChatEvent, { type: 'message' }>> = {}) =>
    ({
      type: 'message',
      threadId: 'c1',
      author: 'person',
      message: { id: 'm1', from: 'them', text: 'Je regarde.', time: '10:15', date: '2026-11-01' },
      ...over,
    }) as Extract<ChatEvent, { type: 'message' }>;

  it('appends the message, counts it unread and moves the thread first', () => {
    const other = thread({ id: 'c2', kind: 'agency', name: 'Atlas' });
    const res = applyLiveMessage([other, thread()], event(), false);
    expect(res.threads?.[0]).toMatchObject({ id: 'c1', unread: true, unreadCount: 1, time: '10:15' });
    expect(res.threads?.[0]?.messages.map((m) => m.id)).toEqual(['m0', 'm1']);
    expect(res.reconcile).toBe(false);
    expect(res.incoming?.message.id).toBe('m1');
  });

  it('does not count what the client is reading, nor its own messages', () => {
    expect(applyLiveMessage([thread()], event(), true).threads?.[0]).toMatchObject({ unread: false, unreadCount: 0 });
    const own = applyLiveMessage(
      [thread()],
      event({ author: 'client', message: { id: 'm2', from: 'me', text: 'Merci', time: '10:16' } }),
      false,
    );
    expect(own.threads?.[0]?.unreadCount).toBe(0);
    expect(own.incoming).toBeNull();
  });

  it('ignores a message already shown and re-reads the list for unknown threads or bot steps', () => {
    expect(applyLiveMessage([thread()], event({ message: { id: 'm0', from: 'me', text: 'x', time: '' } }), false)).toEqual(
      { threads: null, reconcile: false, incoming: null },
    );
    expect(applyLiveMessage([thread()], event({ threadId: 'zz' }), false).reconcile).toBe(true);
    expect(applyLiveMessage(undefined, event(), false).reconcile).toBe(true);
    expect(applyLiveMessage([thread()], event({ author: 'bot' }), false).reconcile).toBe(true);
  });
});

describe('the default socket (socket.io-client loaded with the first connection)', () => {
  const blank: SocketOptions = { path: '', auth: { token: '' }, transports: [] };

  it('connects once the client is loaded, with its listeners and rooms, as with an immediate socket', async () => {
    io.mockReset();
    const s = new FakeSocket('', blank);
    io.mockReturnValue(s);
    const live = createChatLive({ url: 'http://api.test' });
    live.start({ userId: 'u1', token: 't1' });
    live.join('c1');
    expect(io).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(io).toHaveBeenCalledWith('http://api.test', expect.objectContaining({ auth: { token: 't1' } })),
    );
    s.fire('connect');
    expect(s.emitted.map(([e]) => e)).toEqual(['register', 'chat:join']);
    expect(live.isLive()).toBe(true);
    live.stop();
    expect(s.disconnected).toBe(true);
  });

  it('never connects when stopped before the client is loaded', async () => {
    io.mockReset();
    const live = createChatLive({ url: 'http://api.test' });
    live.start({ userId: 'u1', token: 't1' });
    live.stop();
    // The factory's own `import()` of the same module settles first.
    await import('socket.io-client');
    expect(io).not.toHaveBeenCalled();
  });
});
