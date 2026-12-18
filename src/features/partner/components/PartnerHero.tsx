import type { ReactNode } from 'react';
import { Icon } from '@/design-system';
import { useT } from '@/i18n';
import { HERO_SHOT, SHOT_HEIGHT, SHOT_WIDTH } from '../content';
import { messages } from '../i18n';
import { PhoneShot } from './PhoneShot';
import { StoreBadges, type BadgePage } from './StoreBadges';
import styles from './PartnerHero.module.css';

/**
 * Dark hero (`.pt-hero`): the app pitch, the store badges and the app's «Aujourd'hui» screen. `copy` picks the texts:
 * `hero.*` («Devenir partenaire») or `soft.hero.*` (the software page). `action`: the secondary button under the ticks.
 */
export function PartnerHero({
  copy,
  page,
  action,
}: {
  copy: 'hero' | 'soft.hero';
  page: BadgePage;
  action: (className: string) => ReactNode;
}) {
  const t = useT(messages);

  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={`t-eyebrow m-rise ${styles.eyebrow}`}>{t(`${copy}.eyebrow`)}</span>
        <h1 className={`m-rise m-d1 ${styles.title}`}>
          {t.rich(`${copy}.title`, {
            accent: (chunks) => <span className={`t-serif ${styles.accent}`}>{chunks}</span>,
          })}
        </h1>
        <p className={`m-rise m-d2 ${styles.lead}`}>{t(`${copy}.lead`)}</p>
        <StoreBadges page={page} source="hero" className="m-rise m-d3" />
        <ul className={`m-rise m-d4 ${styles.ticks}`}>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t(`${copy}.trial`)}
          </li>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t(`${copy}.noCard`)}
          </li>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t(`${copy}.vehicles`)}
          </li>
        </ul>
        <div className="m-rise m-d4">{action(styles.how ?? '')}</div>
      </div>
      <span className={styles.backCard} aria-hidden="true" />
      <PhoneShot
        className={styles.phone}
        src={HERO_SHOT}
        alt={t(`${copy}.shotAlt`)}
        width={SHOT_WIDTH}
        height={SHOT_HEIGHT}
        priority
      />
    </section>
  );
}
