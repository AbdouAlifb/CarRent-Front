// services/agencyChat.ts — pure logic for the storefront's two-section inbox.
//
// The web counterpart of Cardnd_Mobile/lib/agencyChat.ts. The two are deliberate
// parallels rather than a shared package: the storefront and the app are separate
// builds with no common module, so the rules are restated here and both are covered
// by their own tests. If you change a rule (closure, alignment, sectioning), change
// it in both — they are listed together in specs/modules/chat/01-agency-channel.md.
//
// D3 — Support pinned on top, agency threads below.
// D2 — the counterparty is the agency ENTITY; alignment keys off senderModel only.
// D5 — a thread goes read-only 7 days after the return date.

import type { Conversation, Message } from './chatApi';

export const SUPPORT_SECTION = 'support';
export const AGENCY_SECTION = 'agency';

export function isAgencyConversation(conv: Conversation | null | undefined): boolean {
  return conv?.channel === 'agency';
}

/** Mirrors the backend `isAgencyThreadOpen`. */
export function isAgencyThreadClosed(
  conv: Conversation | null | undefined,
  now: Date = new Date()
): boolean {
  if (!conv) return true;
  if (conv.status === 'archived') return true;
  const closesAt = conv.agencyParty?.closesAt;
  return !!closesAt && now > new Date(closesAt);
}

/**
 * May the client type? The server's `canWrite` wins when present so the composer
 * can never disagree with the send guard; `closesAt` is the list-payload fallback.
 */
export function canClientWrite(
  conv: Conversation | null | undefined,
  now: Date = new Date()
): boolean {
  if (!conv) return false;
  if (typeof conv.canWrite === 'boolean') return conv.canWrite;
  return !isAgencyThreadClosed(conv, now);
}

/**
 * The agency's display name — never a person (D2).
 *
 * ⚠️ The field is **`agencyName`**. The Agency model has no `name` field at all, so
 * reading `name` (and the backend `select('name')` that fed it) resolved to
 * `undefined` on every thread and the whole inbox fell through to the literal string
 * "Agence". `name` is still read as a fallback in case a caller pre-normalises.
 */
export function agencyName(conv: Conversation | null | undefined): string {
  const party: any = conv?.agency;
  const viaCar: any = conv?.reservation?.car?.agencyId;
  return (
    party?.agencyName ||
    party?.name ||
    viaCar?.agencyName ||
    viaCar?.name ||
    'Agence'
  );
}

/**
 * Up to two initials for the agency avatar.
 *
 * An agency thread must never wear the Cardnd support avatar: the client is talking
 * to a rental agency, not to Cardnd, and reusing support's face (or its presence
 * dot) misrepresents who is on the other end.
 */
export function agencyInitials(conv: Conversation | null | undefined): string {
  const words = agencyName(conv).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'A';
  return words.slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

/**
 * This client's unread count on one thread.
 *
 * `unreadCounts` is keyed by participant, and the client is the only participant on
 * an agency thread (D2) — so this is the client's counter on either channel.
 * `participant` may arrive populated or as a bare id depending on the endpoint.
 */
export function unreadOf(
  conv: Conversation | null | undefined,
  clientId: string | null | undefined
): number {
  if (!conv || !clientId) return 0;
  const entry = (conv.unreadCounts || []).find((u: any) => {
    const p = u?.participant;
    if (!p) return false;
    const id = typeof p === 'object' ? (p._id ?? p.id) : p;
    return String(id) === String(clientId);
  });
  const count = entry?.count;
  return typeof count === 'number' && count > 0 ? count : 0;
}

/** One badge across BOTH channels — the web twin of mobile's D3 single badge. */
export function totalUnread(
  conversations: Conversation[] | null | undefined,
  clientId: string | null | undefined
): number {
  return (conversations || []).reduce((sum, c) => sum + unreadOf(c, clientId), 0);
}

/** The agency threads a client may still write in — drives the bubble's pill strip. */
export function openAgencyThreads(
  conversations: Conversation[] | null | undefined,
  now: Date = new Date()
): Conversation[] {
  return (conversations || []).filter(
    c => isAgencyConversation(c) && !isAgencyThreadClosed(c, now)
  );
}

/**
 * Which thread the bubble should show when it opens.
 *
 * The most recent UNREAD wins over support: opening onto support while an agency
 * reply sits unread one pill away is how a client misses the message entirely.
 * With nothing unread the client lands on support, which is the bubble's historical
 * behaviour and what the "Besoin d'aide ?" tooltip promises.
 *
 * Returns a conversation id, or null meaning "the support thread".
 */
export function pickDefaultThread(
  conversations: Conversation[] | null | undefined,
  clientId: string | null | undefined,
  now: Date = new Date()
): string | null {
  const unreadAgency = openAgencyThreads(conversations, now)
    .filter(c => unreadOf(c, clientId) > 0)
    .sort((a, b) => {
      const at = new Date(a.lastMessage?.sentAt || a.updatedAt || 0).getTime();
      const bt = new Date(b.lastMessage?.sentAt || b.updatedAt || 0).getTime();
      return bt - at;
    });
  return unreadAgency.length > 0 ? unreadAgency[0]._id : null;
}

/** Short booking handle, matching what the reservation pages show. */
export function bookingHandle(conv: Conversation | null | undefined): string | null {
  const id = conv?.reservation?._id || conv?.reservation;
  if (!id || typeof id === 'object') return null;
  return String(id).slice(-8).toUpperCase();
}

/** Vehicle + booking handle, the secondary line of an agency row. */
export function agencySubtitle(conv: Conversation | null | undefined): string {
  const car = conv?.reservation?.car;
  const vehicle = [car?.brand, car?.subBrand].filter(Boolean).join(' ').trim();
  return [vehicle, bookingHandle(conv)].filter(Boolean).join(' · ');
}

/**
 * Bubble side from the client's perspective. `senderModel` alone decides it, which
 * is what keeps an agency admin who is a `client` DOC off the customer's own side
 * of the conversation (D2).
 */
export function messageAlignment(msg: Message | null | undefined): 'own' | 'other' | 'system' {
  if (!msg) return 'system';
  if (msg.senderModel === 'system' || msg.contentType === 'system') return 'system';
  return msg.senderModel === 'client' ? 'own' : 'other';
}

/** Split a `?channel=all` payload into the inbox's two sections (D3). */
export function buildInboxSections(
  conversations: Conversation[] | null | undefined
): { key: string; data: Conversation[] }[] {
  const all = conversations || [];
  const support = all.filter(c => !isAgencyConversation(c));
  const agency = all.filter(isAgencyConversation);

  const byRecency = (a: Conversation, b: Conversation) => {
    const at = new Date(a.lastMessage?.sentAt || a.updatedAt || 0).getTime();
    const bt = new Date(b.lastMessage?.sentAt || b.updatedAt || 0).getTime();
    return bt - at;
  };

  const sections: { key: string; data: Conversation[] }[] = [];
  if (support.length > 0) sections.push({ key: SUPPORT_SECTION, data: support.sort(byRecency) });
  if (agency.length > 0) sections.push({ key: AGENCY_SECTION, data: agency.sort(byRecency) });
  return sections;
}
