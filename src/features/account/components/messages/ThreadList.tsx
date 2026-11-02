import clsx from 'clsx';
import { useT } from '@/i18n';
import type { Thread } from '@/services/domain';
import { messages, type AccountT } from '../../i18n';
import { ThreadAvatar } from './ThreadAvatar';
import styles from './ThreadList.module.css';

function lastLine(thread: Thread, t: AccountT) {
  if (thread.draft) return t('list.start');
  if (thread.state === 'closed') return t('list.closed');
  const last = thread.messages[thread.messages.length - 1];
  if (!last) return '';
  return last.from === 'me' ? t('list.you', { text: last.text }) : last.text;
}

interface ThreadListProps {
  threads: Thread[];
  selectedId: string | null;
  onOpen: (id: string) => void;
}

/** Conversations (`.msg-l`): avatar, name, last message, time and the unread dot. */
export function ThreadList({ threads, selectedId, onOpen }: ThreadListProps) {
  const t = useT(messages);
  return (
    <>
      <ul className={styles.list} aria-label={t('list.label')}>
        {threads.map((thread) => {
          const on = thread.id === selectedId;
          return (
            <li key={thread.id}>
              <button
                type="button"
                className={clsx(styles.item, on && styles.on)}
                aria-current={on || undefined}
                onClick={() => onOpen(thread.id)}
              >
                <ThreadAvatar thread={thread} className={styles.avatar} />
                <span className={styles.text}>
                  <b className={styles.name}>{thread.name}</b>
                  <span className={styles.last}>{lastLine(thread, t)}</span>
                </span>
                <span className={styles.meta}>
                  <span className={styles.time}>{thread.time}</span>
                  {thread.unread && (
                    <span className={styles.unread}>
                      <span className="u-visually-hidden">
                        {t('list.unread', { count: Math.max(1, thread.unreadCount ?? 1) })}
                      </span>
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={clsx('t-small t-muted', styles.note)}>{t('list.note')}</p>
    </>
  );
}
