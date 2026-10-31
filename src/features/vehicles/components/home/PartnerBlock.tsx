import clsx from 'clsx';
import { paths } from '@/app/paths';
import { ButtonLink, Icon } from '@/design-system';
import styles from './PartnerBlock.module.css';

/** Forest-green block for rental agencies (`.partner`), linking to the partner page. */
export function PartnerBlock() {
  return (
    <section className="l-wrap l-section">
      <div className={styles.partner}>
        <div className={styles.copy}>
          <span className={clsx('t-eyebrow', styles.eb)}>Agences de location</span>
          <h2 className={clsx('t-display t-h2', styles.h2)}>
            Louez votre flotte <span className="t-serif">sans courir après les clients.</span>
          </h2>
          <p className={styles.p}>
            Recevez des demandes déjà pré-autorisées, acceptez celles qui vous conviennent et remettez le véhicule sur
            présentation du bon.
          </p>
          <div>
            <ButtonLink variant="lime" to={paths.partner}>
              Devenir partenaire
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        </div>
        <div className={styles.stat}>
          <div>
            <b className="t-display">20</b>
            <span>villes couvertes au Maroc</span>
          </div>
          <div>
            <b className="t-display">
              1<sup>re</sup>
            </b>
            <span>agence qui accepte remporte la réservation</span>
          </div>
          <div>
            <b className="t-display">100 %</b>
            <span>des demandes pré-autorisées</span>
          </div>
        </div>
      </div>
    </section>
  );
}
