import clsx from 'clsx';
import { paths } from '@/app/paths';
import { ButtonLink, Icon } from '@/design-system';
import carImage from '../assets/cross-sell-car.png';
import styles from './CarsCrossLink.module.css';

/** «Expérience + voiture» block (`.cars-x`): a plain link to the vehicles, no discount claim. */
export function CarsCrossLink({ city }: { city: string }) {
  return (
    <div className={styles.box}>
      <div className={styles.text}>
        <span className={clsx('t-eyebrow', styles.eyebrow)}>Expérience + voiture</span>
        <h3 className={clsx('t-display', styles.title)}>Continuez le voyage en voiture</h3>
        <p className={styles.lead}>
          Louez une voiture auprès d’agences vérifiées à {city}, au prix affiché, et partez à votre rythme.
        </p>
      </div>
      <img className={styles.car} src={carImage} alt="" loading="lazy" />
      <ButtonLink variant="lime" to={paths.home} className={styles.cta}>
        Voir les voitures
        <Icon name="arrowRight" size={17} strokeWidth={2.2} />
      </ButtonLink>
    </div>
  );
}
