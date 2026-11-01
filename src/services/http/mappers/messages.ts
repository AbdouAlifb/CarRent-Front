/**
 * Messages: conversation and message schemas, mappers to `Thread` / `Message`.
 * Endpoints: /api/conversations/my?channel=all, /api/conversations (support find-or-create),
 * /api/conversations/:id/messages, /:id/read, /:id/bot-response. Live updates (socket) come later:
 * the page polls.
 */
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { z } from 'zod';
import { toISODate } from '@/lib/clock';
import { formatDayShort } from '@/lib/format';
import type { Message, Thread } from '../../domain';
import { utcDay } from './bookings';

const s = z.string().nullish();
const n = z.number().nullish();

const ButtonSchema = z.object({ id: z.string(), label: z.string(), action: s }).passthrough();
export const MessageSchema = z
  .object({
    _id: z.string(),
    senderModel: s,
    content: z.string().default(''),
    contentType: s,
    createdAt: s,
    metadata: z
      .object({ buttons: z.array(ButtonSchema).nullish(), selectedButtonId: s, systemAction: s })
      .passthrough()
      .nullish(),
  })
  .passthrough();
export type MessageRecord = z.infer<typeof MessageSchema>;
export const MessagePageSchema = z
  .object({ messages: z.array(MessageSchema).default([]), hasMore: z.boolean().nullish() })
  .passthrough();

const ParticipantRef = z.union([z.string(), z.object({ _id: z.string() }).passthrough()]);
export const ConversationSchema = z
  .object({
    _id: z.string(),
    channel: s,
    status: s,
    botState: z.object({ step: s }).passthrough().nullish(),
    agency: z.union([z.string(), z.object({ _id: z.string(), agencyName: s }).passthrough()]).nullish(),
    reservation: z
      .union([
        z.string(),
        z
          .object({
            _id: z.string(),
            startDate: s,
            returnDate: s,
            car: z.union([z.string(), z.object({ brand: s, subBrand: s, city: s }).passthrough()]).nullish(),
          })
          .passthrough(),
      ])
      .nullish(),
    unreadCounts: z
      .array(z.object({ participantModel: s, participant: ParticipantRef, count: n }).passthrough())
      .nullish(),
    lastMessage: z.object({ content: s, sentAt: s }).passthrough().nullish(),
    updatedAt: s,
    createdAt: s,
  })
  .passthrough();
export type ConversationRecord = z.infer<typeof ConversationSchema>;
export const ConversationListSchema = z.array(ConversationSchema);

const refId = (v: z.infer<typeof ParticipantRef>) => (typeof v === 'string' ? v : v._id);

/** «09:12» today, «12 nov.» before. */
export function threadTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return isToday(d) ? format(d, 'HH:mm') : format(d, 'd MMM', { locale: fr });
}

export function toMessage(m: MessageRecord): Message {
  const d = m.createdAt ? new Date(m.createdAt) : new Date();
  return {
    id: m._id,
    from: m.senderModel === 'client' ? 'me' : 'them',
    text: m.content,
    time: format(d, 'HH:mm'),
    date: toISODate(d),
  };
}

/** The choices of the support bot still waiting for an answer (latest prompt, not yet answered). */
export function pendingBotButtons(c: ConversationRecord, messages: MessageRecord[]) {
  if (c.status !== 'bot_flow') return [];
  const prompt = [...messages].reverse().find((m) => m.metadata?.buttons?.length);
  if (!prompt || prompt.metadata?.selectedButtonId) return [];
  return prompt.metadata?.buttons ?? [];
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export function toThread(c: ConversationRecord, messages: MessageRecord[], clientId: string): Thread {
  const agency = c.channel === 'agency';
  const agencyName = c.agency && typeof c.agency === 'object' ? (c.agency.agencyName ?? '') : '';
  const resv = c.reservation && typeof c.reservation === 'object' ? c.reservation : null;
  const car = resv?.car && typeof resv.car === 'object' ? resv.car : null;
  const carName = [car?.brand, car?.subBrand].filter(Boolean).join(' ');
  const name = agency ? agencyName || 'Agence partenaire' : 'Support Cardnd';
  const unread = (c.unreadCounts ?? []).some(
    (u) => u.participantModel === 'client' && refId(u.participant) === clientId && Number(u.count) > 0,
  );
  const last = messages[messages.length - 1];
  const buttons = pendingBotButtons(c, messages);
  return {
    id: c._id,
    kind: agency ? 'agency' : 'support',
    name,
    subtitle: agency
      ? [
          carName,
          resv?.startDate
            ? `${formatDayShort(utcDay(resv.startDate))} → ${formatDayShort(utcDay(resv.returnDate))}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'Votre réservation'
      : 'Assistance 24/7',
    initials: agency ? initialsOf(name) || 'AP' : 'C',
    unread,
    time: threadTime(last?.createdAt ?? c.lastMessage?.sentAt ?? c.updatedAt),
    messages: messages.filter((m) => m.content.trim()).map(toMessage),
    quickReplies: buttons.length ? buttons.map((x) => x.label) : undefined,
  };
}
