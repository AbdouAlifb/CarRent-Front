import clsx from 'clsx';
import { useId, useState } from 'react';
import { Icon } from '@/design-system';
import type { FaqItem } from '../seo';
import styles from './PartnerFaq.module.css';

/**
 * Accordion (`.faq`): one answer open at a time, the first one open on arrival. `items` come from `../seo`
 * (`partnerFaq`, `softwareFaq`), the same list as the page's FAQPage markup.
 */
export function PartnerFaq({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <div className={styles.faq}>
      {items.map((item, i) => {
        const on = open === i;
        return (
          <div key={item.q} className={clsx(styles.item, on && styles.on)}>
            <h3>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={`${base}-${i}`}
                onClick={() => setOpen(on ? -1 : i)}
              >
                {item.q}
                <Icon name="chevronRight" size={18} strokeWidth={2.2} />
              </button>
            </h3>
            {on && (
              <p id={`${base}-${i}`} className={styles.answer}>
                {item.a}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
