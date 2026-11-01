import { SUPPORT_DRAFT_ID, type Thread } from '@/services/domain';

/**
 * The support conversation before it exists (P8): shown after «Nouvelle conversation»; its first message
 * creates it on the server (the list itself offers the same draft when the client never wrote to support).
 */
export const SUPPORT_DRAFT: Thread = {
  id: SUPPORT_DRAFT_ID,
  kind: 'support',
  name: 'Support Cardnd',
  subtitle: 'Assistance 24/7',
  initials: 'C',
  unread: false,
  unreadCount: 0,
  time: '',
  messages: [],
  state: 'open',
  draft: true,
};
