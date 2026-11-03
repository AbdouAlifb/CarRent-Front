import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Icon } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './MessagesLayout.module.css';

interface MessagesLayoutProps {
  /** A conversation is open: on mobile it takes the whole screen and the list is hidden. */
  open: boolean;
  list: ReactNode;
  pane: ReactNode;
}

/** Two panes on desktop (`.msg`: list | conversation), one at a time below 900 px. */
export function MessagesLayout({ open, list, pane }: MessagesLayoutProps) {
  return (
    <div className={clsx(styles.msg, open && styles.open)}>
      <div className={styles.list}>{list}</div>
      <div className={styles.pane}>{pane}</div>
    </div>
  );
}

/** «Sélectionnez une conversation» (`.msg-empty`). */
export function NoThreadSelected() {
  const t = useT(messages);
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>
        <Icon name="chat" size={28} strokeWidth={1.9} />
      </span>
      <b className={styles.emptyTitle}>{t('messages.none.title')}</b>
      <p className="t-small t-muted">{t('messages.none.text')}</p>
    </div>
  );
}
