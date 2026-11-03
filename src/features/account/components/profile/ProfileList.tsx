import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './ProfileList.module.css';

/** A rounded group of rows (`.plist`). */
export function ProfileGroup({ children }: { children: ReactNode }) {
  return <div className={styles.group}>{children}</div>;
}

/** Stack of groups (`.prof-list`). */
export function ProfileList({ children }: { children: ReactNode }) {
  return <div className={styles.list}>{children}</div>;
}

interface ProfileRowProps {
  icon: IconName;
  title: string;
  hint: ReactNode;
  /** Navigates when set, otherwise `onClick`. */
  to?: string;
  /** External page (opens in a new tab), e.g. the agency dashboard. */
  href?: string;
  onClick?: () => void;
  /** Count bubble before the chevron (unread messages). */
  count?: number;
  /** Logout look: red icon tile, no chevron. */
  danger?: boolean;
}

/** One row: icon tile, title with a hint below, optional count, chevron. A link or a button. */
export function ProfileRow({ icon, title, hint, to, href, onClick, count, danger }: ProfileRowProps) {
  const t = useT(messages);
  const content = (
    <>
      <span className={clsx(styles.icon, danger && styles.danger)}>
        <Icon name={icon} size={19} strokeWidth={1.9} />
      </span>
      <span className={styles.text}>
        {title}
        <small>{hint}</small>
      </span>
      {count ? (
        <span className={styles.count} aria-label={t('profile.rowUnread', { count })}>
          {count}
        </span>
      ) : null}
      {!danger && <Icon name="chevronRight" size={18} strokeWidth={2} />}
    </>
  );
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={styles.row}>
        {content}
      </a>
    );
  return to ? (
    <Link to={to} className={styles.row}>
      {content}
    </Link>
  ) : (
    <button type="button" className={styles.row} onClick={onClick}>
      {content}
    </button>
  );
}
