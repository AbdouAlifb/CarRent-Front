import clsx from 'clsx';
import { Icon } from '@/design-system';
import type { FaqEntry } from '../data/types';
import styles from './FaqAccordion.module.css';

interface FaqAccordionProps {
  items: readonly FaqEntry[];
  /** Id of the open question (one at a time, owned by the page). */
  openId: string | null;
  onToggle: (id: string) => void;
}

/**
 * Accordion (`.faq` / `.faq-i`). Each question is a heading wrapping a button with `aria-expanded`
 * and `aria-controls`; the answer stays in the DOM (hidden) so the reference always resolves.
 */
export function FaqAccordion({ items, openId, onToggle }: FaqAccordionProps) {
  return (
    <div className={styles.faq}>
      {items.map((item) => {
        const open = item.id === openId;
        const qId = `faq-${item.id}-q`;
        const aId = `faq-${item.id}-a`;
        return (
          <div key={item.id} className={clsx(styles.item, open && styles.on)}>
            <h3 className={styles.q}>
              <button type="button" id={qId} aria-expanded={open} aria-controls={aId} onClick={() => onToggle(item.id)}>
                <span>{item.q}</span>
                <Icon name="chevronRight" size={18} strokeWidth={2.2} className={styles.chev} />
              </button>
            </h3>
            <div id={aId} className={styles.a} hidden={!open}>
              <p>{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
