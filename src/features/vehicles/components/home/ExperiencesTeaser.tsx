import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { ButtonLink, Icon, Pill, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ExperienceSummary } from '@/services/domain';
import { messages } from '../../i18n';
import styles from './ExperiencesTeaser.module.css';

/** Dark experiences teaser (`.xs`) with the first three experiences. Rendered only when activities are enabled. */
export function ExperiencesTeaser({ experiences }: { experiences: ExperienceSummary[] | undefined }) {
  const navigate = useNavigate();
  const money = useMoney();
  const t = useT(messages);
  const tk = useT(ns.components);
  return (
    <section className="l-wrap l-section">
      <div className={styles.xs}>
        <div className={styles.copy}>
          <Pill tone="saffron" className={styles.pill}>
            {t('teaser.pill')}
          </Pill>
          <h2 className={clsx('t-display t-h2', styles.h2)}>
            {t.rich('teaser.title', { serif: (c) => <span className="t-serif">{c}</span> })}
          </h2>
          <p className={styles.p}>{t('teaser.text')}</p>
          <div>
            <ButtonLink variant="saffron" to={paths.experiences}>
              {t('teaser.cta')}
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
                    {e.fromPrice !== null && (
                      <span>
                        {t.rich('teaser.from', {
                          price: money(e.fromPrice),
                          unit: tk(e.priceUnit === 'vehicle' ? 'experience.perVehicle' : 'experience.perPerson'),
                        })}
                      </span>
                    )}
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
