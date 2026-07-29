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

/** The agency's display name — never a person (D2). */
export function agencyName(conv: Conversation | null | undefined): string {
  return conv?.agency?.name || conv?.reservation?.car?.agencyId?.name || 'Agence';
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
