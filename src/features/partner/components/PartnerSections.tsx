import { Icon } from '@/design-system';
import { REASONS, STEPS } from '../content';
import styles from './PartnerSections.module.css';

/** Section title (`.sec-hd`): eyebrow, then «Lead *accent*». */
export function SectionHead({
  eyebrow,
  lead,
  accent,
  id,
}: {
  eyebrow: string;
  lead: string;
  accent: string;
  id?: string;
}) {
  return (
    <div className="l-section-head">
      <div>
        <span className="t-eyebrow">{eyebrow}</span>
        <h2 id={id} className={`t-display t-h2 ${styles.h2}`}>
          {lead} <span className="t-serif">{accent}</span>
        </h2>
      </div>
    </div>
  );
}

/** «En 3 étapes» (`.pt-steps`). */
export function PartnerSteps() {
  return (
    <ol className={styles.steps}>
      {STEPS.map((s, i) => (
        <li key={s.title} className={styles.step}>
          <span className={styles.stepIcon}>
            <Icon name={s.icon} size={22} strokeWidth={s.stroke} />
          </span>
          <span className={styles.stepNo}>Étape {i + 1}</span>
          <b className="t-display t-h3">{s.title}</b>
          <p className="t-small t-muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** «Pourquoi Cardnd» (`.pt-why`). */
export function PartnerReasons() {
  return (
    <ul className={styles.reasons}>
      {REASONS.map((r) => (
        <li key={r.title}>
          <span className={styles.reasonIcon}>
            <Icon name={r.icon} size={24} strokeWidth={1.9} />
          </span>
          <b>{r.title}</b>
          <p>{r.text}</p>
        </li>
      ))}
    </ul>
  );
}
