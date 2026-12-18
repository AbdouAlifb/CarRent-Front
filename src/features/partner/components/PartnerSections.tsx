import { Icon } from '@/design-system';
import { useT } from '@/i18n';
import { REASONS, SHOT_HEIGHT, SHOT_WIDTH, STEPS } from '../content';
import { messages } from '../i18n';
import { PhoneShot } from './PhoneShot';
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

/** The guide: one card per step, with the app screen it happens on (a swipeable rail on phones). */
export function PartnerSteps() {
  const t = useT(messages);
  return (
    <ol className={styles.steps}>
      {STEPS.map((s, i) => (
        <li key={s.id} className={styles.step}>
          <PhoneShot
            className={styles.shot}
            src={s.image}
            alt={t(`steps.${s.id}.alt`)}
            width={SHOT_WIDTH}
            height={SHOT_HEIGHT}
          />
          <span className={styles.stepNo}>{t.rich('step', { number: i + 1 })}</span>
          <b className="t-display t-h3">{t(`steps.${s.id}.title`)}</b>
          <p className="t-small t-muted">{t(`steps.${s.id}.text`)}</p>
        </li>
      ))}
    </ol>
  );
}

/** «Pourquoi Cardnd» (`.pt-why`). */
export function PartnerReasons() {
  const t = useT(messages);
  return (
    <ul className={styles.reasons}>
      {REASONS.map((r) => (
        <li key={r.id}>
          <span className={styles.reasonIcon}>
            <Icon name={r.icon} size={24} strokeWidth={1.9} />
          </span>
          <b>{t(`reasons.${r.id}.title`)}</b>
          <p>{t(`reasons.${r.id}.text`)}</p>
        </li>
      ))}
    </ul>
  );
}
