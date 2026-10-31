import clsx from 'clsx';
import { Icon } from '@/design-system';
import styles from './HowItWorks.module.css';

const STEPS = [
  {
    title: 'Choisissez votre modèle',
    text: "Le prix total s'affiche avant de réserver, frais de service compris. Pas de surprise au comptoir.",
  },
  {
    title: 'Une agence vérifiée confirme',
    text: "Votre carte est pré-autorisée, pas débitée. Elle n'est débitée qu'au moment où l'agence accepte.",
  },
  {
    title: 'Présentez votre bon',
    text: "QR code et code PIN à l'agence, ou livraison à votre adresse. La caution est gérée par l'agence.",
  },
];

/** «Comment ça marche»: three steps under an animated route track. */
export function HowItWorks({ headingClassName }: { headingClassName?: string }) {
  return (
    <section className="l-wrap l-section">
      <div className={styles.intro}>
        <span className="t-eyebrow">Comment ça marche</span>
        <h2 className={clsx('t-display t-h2', headingClassName)}>
          Réserver sur Cardnd, <span className="t-serif">sans mauvaise surprise.</span>
        </h2>
        <p className={clsx('t-lead', styles.lead)}>
          Vous réservez un modèle. Cardnd transmet votre demande aux agences vérifiées ; la première qui confirme vous
          remet le véhicule.
        </p>
      </div>
      <div className={styles.track} aria-hidden="true">
        <span className={styles.ln} />
        <span className={clsx(styles.stop, styles.at0)} />
        <span className={clsx(styles.stop, styles.at50)} />
        <span className={clsx(styles.stop, styles.at100)} />
        <span className={styles.mover}>
          <Icon name="car" size={22} strokeWidth={1.9} />
        </span>
      </div>
      <ol className={styles.steps}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={styles.step}>
            <span className={styles.n}>{i + 1}</span>
            <h3 className="t-display t-h3">{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
