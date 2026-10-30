import { useSession, useThreads } from '@/services/queries';

/** Unread conversations for the signed-in user (badge on Messages and Profil). */
export function useUnreadCount(): number {
  const { data: user } = useSession();
  const { data: threads } = useThreads(!!user);
  return user ? (threads ?? []).filter((t) => t.unread).length : 0;
}

export const messagesLabel = (n: number) => `Messages${n ? `, ${n} ${n > 1 ? 'non lus' : 'non lu'}` : ''}`;
