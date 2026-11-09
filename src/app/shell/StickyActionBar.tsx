import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useHydrated } from '@/lib/hooks/useHydrated';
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
 * A portal into `document.body`: nothing at build time and while a prerendered page hydrates (Decision 118), then
 * it slides in as always (fixed, it moves nothing). Everywhere else it is there from the first render.
 */
export function StickyActionBar({ amount, caption, action }: Props) {
  const hydrated = useHydrated();
  if (!hydrated) return null;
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
