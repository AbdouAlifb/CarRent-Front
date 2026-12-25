import clsx from 'clsx';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import styles from './HowItWorks.module.css';

const STEPS = [
  { title: 'how.1.title', text: 'how.1.text' },
  { title: 'how.2.title', text: 'how.2.text' },
  { title: 'how.3.title', text: 'how.3.text' },
] as const;

/** «Comment ça marche»: three plain numbered steps (Decision 130). */
export function HowItWorks({ headingClassName }: { headingClassName?: string }) {
  const t = useT(messages);
  return (
    <section className="l-wrap l-section">
      <div>
        <span className="t-eyebrow">{t('how.eyebrow')}</span>
        <h2 className={clsx('t-display t-h2', headingClassName)}>
          {t.rich('how.title', { serif: (c) => <span className="t-serif">{c}</span> })}
        </h2>
        <p className="t-lead">{t('how.lead')}</p>
      </div>
      <ol className={styles.steps}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={styles.step}>
            <span className={styles.n}>{i + 1}</span>
            <h3 className="t-display t-h3">{t(s.title)}</h3>
            <p>{t(s.text)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
