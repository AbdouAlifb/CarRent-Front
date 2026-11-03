import type { ns, Translate } from '@/i18n';
import { SUPPORT_DRAFT_ID, type Thread } from '@/services/domain';

type LabelsT = Translate<(typeof ns.labels)['catalogues']['fr']>;

/**
 * The support conversation before it exists (P8): shown after «Nouvelle conversation»; its first message
 * creates it on the server (the list itself offers the same draft when the client never wrote to support).
 * Built at render (`useT(ns.labels)`), so its name follows the language.
 */
export const supportDraft = (tl: LabelsT): Thread => ({
  id: SUPPORT_DRAFT_ID,
  kind: 'support',
  name: tl('thread.support'),
  subtitle: tl('thread.supportSubtitle'),
  initials: 'C',
  unread: false,
  unreadCount: 0,
  time: '',
  messages: [],
  state: 'open',
  draft: true,
});
