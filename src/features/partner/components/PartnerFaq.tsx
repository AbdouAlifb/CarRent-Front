import clsx from 'clsx';
import { useId, useState } from 'react';
import { Icon } from '@/design-system';
import { FAQ } from '../content';
import styles from './PartnerFaq.module.css';

/** Accordion (`.faq`): one answer open at a time, the first one open on arrival. */
export function PartnerFaq() {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <div className={styles.faq}>
      {FAQ.map((item, i) => {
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
