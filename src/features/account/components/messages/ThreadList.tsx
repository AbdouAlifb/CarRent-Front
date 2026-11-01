import clsx from 'clsx';
import type { Thread } from '@/services/domain';
import { ThreadAvatar } from './ThreadAvatar';
import styles from './ThreadList.module.css';

function lastLine(thread: Thread) {
  if (thread.draft) return 'Démarrer une conversation';
  if (thread.state === 'closed') return 'Conversation fermée';
  const last = thread.messages[thread.messages.length - 1];
  if (!last) return '';
  return last.from === 'me' ? `Vous : ${last.text}` : last.text;
}

interface ThreadListProps {
  threads: Thread[];
  selectedId: string | null;
  onOpen: (id: string) => void;
}

/** Conversations (`.msg-l`): avatar, name, last message, time and the unread dot. */
export function ThreadList({ threads, selectedId, onOpen }: ThreadListProps) {
  return (
    <>
      <ul className={styles.list} aria-label="Conversations">
        {threads.map((t) => {
          const on = t.id === selectedId;
          return (
            <li key={t.id}>
              <button
                type="button"
                className={clsx(styles.item, on && styles.on)}
                aria-current={on || undefined}
                onClick={() => onOpen(t.id)}
              >
                <ThreadAvatar thread={t} className={styles.avatar} />
                <span className={styles.text}>
                  <b className={styles.name}>{t.name}</b>
                  <span className={styles.last}>{lastLine(t)}</span>
                </span>
                <span className={styles.meta}>
                  <span className={styles.time}>{t.time}</span>
                  {t.unread && (
                    <span className={styles.unread}>
                      <span className="u-visually-hidden">
                        {t.unreadCount && t.unreadCount > 1 ? `${t.unreadCount} non lus` : 'Non lu'}
                      </span>
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={clsx('t-small t-muted', styles.note)}>Vos échanges avec l’agence passent par Cardnd.</p>
    </>
  );
}
