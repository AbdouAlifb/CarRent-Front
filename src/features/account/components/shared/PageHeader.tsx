import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  /** Plain words, e.g. «Mes». */
  lead: string;
  /** Serif accent, e.g. «voyages». */
  accent: string;
  /** Hidden on mobile, where the top bar already names the page (messages). */
  hideOnMobile?: boolean;
  /** Right-hand content (tabs, a count). */
  children?: ReactNode;
}

/** Account page title (`.page-hd`): «Mes *voyages*». */
export function PageHeader({ lead, accent, hideOnMobile, children }: PageHeaderProps) {
  return (
    <div className={clsx(styles.head, hideOnMobile && styles.mobileHidden)}>
      <h1 className={styles.title}>
        {lead} <span className={clsx('t-serif', styles.accent)}>{accent}</span>
      </h1>
      {children}
    </div>
  );
}
