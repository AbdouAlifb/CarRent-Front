import clsx from 'clsx';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './HowItWorks.module.css';

const STEPS = ['how.1.title', 'how.2.title', 'how.3.title'] as const;

/** «Comment ça marche»: three numbered step titles, no body copy (Decision 130). */
export function HowItWorks({ headingClassName }: { headingClassName?: string }) {
  const t = useT(messages);
  return (
    <section className="l-wrap l-section">
      <div>
        <h2 className={clsx('t-display t-h2', headingClassName)}>
          {t.rich('how.title', { serif: (c) => <span className="t-serif">{c}</span> })}
        </h2>
      </div>
      <ol className={styles.steps}>
        {STEPS.map((s, i) => (
          <li key={s} className={styles.step}>
            <span className={styles.n}>{i + 1}</span>
            <h3 className="t-display t-h3">{t(s)}</h3>
          </li>
        ))}
      </ol>
    </section>
  );
}
