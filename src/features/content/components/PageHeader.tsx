import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  eyebrow?: ReactNode;
  /** h1 content. Wrap the accent word in `<span className="t-serif">`. */
  title: ReactNode;
  lead?: ReactNode;
  /** Right-hand slot (e.g. a pill or a button), aligned to the bottom of the title. */
  aside?: ReactNode;
  centered?: boolean;
  className?: string;
}

/** Page title block (`.page-hd`): optional eyebrow, the page's only h1 with a serif accent, lead. */
export function PageHeader({ eyebrow, title, lead, aside, centered, className }: PageHeaderProps) {
  return (
    <header className={clsx(styles.hd, centered && styles.centered, className)}>
      <div className={styles.text}>
        {eyebrow && <span className="t-eyebrow">{eyebrow}</span>}
        <h1 className={clsx('t-display', styles.title)}>{title}</h1>
        {lead && <p className={clsx('t-lead', styles.lead)}>{lead}</p>}
      </div>
      {aside}
    </header>
  );
}
