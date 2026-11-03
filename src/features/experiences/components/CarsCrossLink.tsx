import clsx from 'clsx';
import { paths } from '@/app/paths';
import { ButtonLink, Icon } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import carImage from '../assets/cross-sell-car.png';
import styles from './CarsCrossLink.module.css';

/** «Expérience + voiture» block (`.cars-x`): a plain link to the vehicles, no discount claim. */
export function CarsCrossLink({ city }: { city: string }) {
  const t = useT(messages);
  return (
    <div className={styles.box}>
      <div className={styles.text}>
        <span className={clsx('t-eyebrow', styles.eyebrow)}>{t('cars.eyebrow')}</span>
        <h3 className={clsx('t-display', styles.title)}>{t('cars.title')}</h3>
        <p className={styles.lead}>{t.rich('cars.text', { city })}</p>
      </div>
      <img className={styles.car} src={carImage} alt="" loading="lazy" />
      <ButtonLink variant="lime" to={paths.home} className={styles.cta}>
        {t('cars.cta')}
        <Icon name="arrowRight" size={17} strokeWidth={2.2} />
      </ButtonLink>
    </div>
  );
}
