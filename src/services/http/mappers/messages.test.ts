import { describe, expect, it } from 'vitest';
import {
  agencyThreadOpen,
  ConversationSchema,
  MessageSchema,
  supportDraftThread,
  toMessages,
  toThread,
  type MessageRecord,
} from './messages';

const ME = 'client-1';
const msg = (over: Record<string, unknown>): MessageRecord =>
  MessageSchema.parse({ _id: 'm', senderModel: 'system', content: 'x', createdAt: '2026-11-01T09:00:00Z', ...over });
const conv = (over: Record<string, unknown> = {}) =>
  ConversationSchema.parse({
    _id: 'c1',
    channel: 'support',
    status: 'bot_flow',
    unreadCounts: [{ participantModel: 'client', participant: ME, count: 3 }],
    ...over,
  });

describe('chat mappers (P8)', () => {
  it('reads the bot state, its pending choices and the unread count', () => {
    const t = toThread(
      conv(),
      [
        msg({ _id: 'w', content: 'Choisissez un sujet :', contentType: 'bot_prompt', metadata: { buttons: [{ id: 'paiement', label: 'Paiement' }] } }),
      ],
      ME,
      { hasMore: true },
    );
    expect(t).toMatchObject({ state: 'bot', quickReplies: ['Paiement'], unread: true, unreadCount: 3, hasMore: true });
    expect(t.ratingPrompt).toBeUndefined();
  });

  it('flags the rating question and shows answered choices as the client’s bubbles', () => {
    const records = [
      msg({ _id: 'w', content: 'Choisissez un sujet :', metadata: { buttons: [{ id: 'paiement', label: 'Paiement' }], selectedButtonId: 'paiement' } }),
      msg({ _id: 'r', content: 'Comment évaluez-vous cette assistance ?', metadata: { systemAction: 'bot_rating', buttons: ['1', '2', '3', '4', '5'].map((n) => ({ id: n, label: n })) } }),
    ];
    const t = toThread(conv(), records, ME);
    expect(t.ratingPrompt).toBe(true);
    expect(t.messages.map((m) => [m.from, m.text])).toEqual([
      ['them', 'Choisissez un sujet :'],
      ['me', 'Paiement'],
      ['them', 'Comment évaluez-vous cette assistance ?'],
    ]);
    const rated = toMessages([{ ...records[1], metadata: { ...records[1]?.metadata, selectedButtonId: '4' } } as MessageRecord]);
    expect(rated.at(-1)).toMatchObject({ id: 'r:choice', from: 'me', text: '4 / 5' });
  });

  it('marks resolved support threads and their rating', () => {
    expect(toThread(conv({ status: 'resolved', satisfactionRating: 5 }), [], ME)).toMatchObject({ state: 'resolved', rated: true });
    expect(toThread(conv({ status: 'waiting_for_agent' }), [], ME)).toMatchObject({ state: 'open', rated: false });
  });

  it('closes agency threads after closesAt or when archived (D5)', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    const agency = (over: Record<string, unknown>) => conv({ channel: 'agency', status: 'active', ...over });
    expect(agencyThreadOpen(agency({ agencyParty: { closesAt: '2026-11-12T00:00:00Z' } }), now)).toBe(true);
    expect(agencyThreadOpen(agency({ agencyParty: { closesAt: '2026-11-09T00:00:00Z' } }), now)).toBe(false);
    expect(agencyThreadOpen(agency({ status: 'archived' }), now)).toBe(false);
    expect(agencyThreadOpen(agency({ canWrite: false }), now)).toBe(false);
    expect(toThread(agency({ agencyParty: { closesAt: '2026-01-01T00:00:00Z' } }), [], ME).state).toBe('closed');
  });

  it('offers a draft support thread', () => {
    expect(supportDraftThread()).toMatchObject({ id: 'support-new', kind: 'support', draft: true, messages: [] });
  });
});
