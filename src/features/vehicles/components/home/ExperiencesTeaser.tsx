import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { ButtonLink, Icon, Pill, Skeleton } from '@/design-system';
import type { ExperienceSummary } from '@/services/domain';
import styles from './ExperiencesTeaser.module.css';

/** Dark experiences teaser (`.xs`) with the first three experiences. Rendered only when activities are enabled. */
export function ExperiencesTeaser({ experiences }: { experiences: ExperienceSummary[] | undefined }) {
  const navigate = useNavigate();
  const money = useMoney();
  return (
    <section className="l-wrap l-section">
      <div className={styles.xs}>
        <div className={styles.copy}>
          <Pill tone="saffron" className={styles.pill}>
            Nouveau · Expériences
          </Pill>
          <h2 className={clsx('t-display t-h2', styles.h2)}>
            Au-delà de la route, <span className="t-serif">le Maroc à vivre.</span>
          </h2>
          <p className={styles.p}>
            Désert d'Agafay, vallée de l'Ourika, Toubkal… Des expériences encadrées par des guides locaux, à réserver en
            quelques minutes.
          </p>
          <div>
            <ButtonLink variant="saffron" to={paths.experiences}>
              Découvrir les expériences
              <Icon name="arrowRight" size={17} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        </div>
        <div className={styles.cards}>
          {experiences
            ? experiences.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={clsx(styles.card, 'm-lift')}
                  onClick={() => navigate(paths.experience(e.id))}
                >
                  <img className="m-lift-photo" src={e.image} alt={e.imageAlt} />
                  <span className={styles.cap}>
                    <b>{e.title}</b>
                    <span>
                      dès {money(e.fromPrice)} {e.priceUnit === 'vehicle' ? '/ véhicule' : '/ pers.'}
                    </span>
                  </span>
                </button>
              ))
            : Array.from({ length: 3 }, (_, i) => (
                <div key={i} className={styles.card}>
                  <Skeleton height="100%" radius={22} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}
