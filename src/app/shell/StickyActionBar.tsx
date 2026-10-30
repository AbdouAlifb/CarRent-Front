import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './StickyActionBar.module.css';

interface Props {
  /** Bold amount, e.g. «1 196 MAD». */
  amount: ReactNode;
  /** Small caption under it, e.g. «4 jours · 13 → 17 nov.». */
  caption: ReactNode;
  /** The primary button. */
  action: ReactNode;
}

/**
 * Mobile sticky action bar (`.mbar`) for detail and checkout pages. Shown ≤ 767 px only.
 * The page's route handle must set `bottomNav: false`, since this bar takes its place.
 */
export function StickyActionBar({ amount, caption, action }: Props) {
  return createPortal(
    <div className={styles.mbar}>
      <div className={styles.text}>
        <b className="t-display">{amount}</b>
        <span>{caption}</span>
      </div>
      {action}
    </div>,
    document.body,
  );
}
