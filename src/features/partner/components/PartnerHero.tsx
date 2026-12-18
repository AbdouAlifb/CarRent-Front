import { Button, Icon } from '@/design-system';
import { useT } from '@/i18n';
import { HERO_SHOT, SHOT_HEIGHT, SHOT_WIDTH } from '../content';
import { messages } from '../i18n';
import { PhoneShot } from './PhoneShot';
import { StoreBadges } from './StoreBadges';
import styles from './PartnerHero.module.css';

/** Dark hero (`.pt-hero`): the app pitch, the store badges and the app's «Aujourd'hui» screen. */
export function PartnerHero({ onGuide }: { onGuide: () => void }) {
  const t = useT(messages);

  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={`t-eyebrow m-rise ${styles.eyebrow}`}>{t('hero.eyebrow')}</span>
        <h1 className={`m-rise m-d1 ${styles.title}`}>
          {t.rich('hero.title', {
            accent: (chunks) => <span className={`t-serif ${styles.accent}`}>{chunks}</span>,
          })}
        </h1>
        <p className={`m-rise m-d2 ${styles.lead}`}>{t('hero.lead')}</p>
        <StoreBadges source="hero" className="m-rise m-d3" />
        <ul className={`m-rise m-d4 ${styles.ticks}`}>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t('hero.trial')}
          </li>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t('hero.noCard')}
          </li>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t('hero.vehicles')}
          </li>
        </ul>
        <div className="m-rise m-d4">
          <Button className={styles.how} onClick={onGuide}>
            {t('hero.guide')}
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
        </div>
      </div>
      <span className={styles.backCard} aria-hidden="true" />
      <PhoneShot
        className={styles.phone}
        src={HERO_SHOT}
        alt={t('hero.shotAlt')}
        width={SHOT_WIDTH}
        height={SHOT_HEIGHT}
        priority
      />
    </section>
  );
}
