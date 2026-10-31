import clsx from 'clsx';
import { useMoney } from '@/app/state/preferences';
import { Icon, Pill, Skeleton } from '@/design-system';
import type { VehicleSummary } from '@/services/domain';
import { pickShowcase, showcaseBadge } from './showcase';
import styles from './HeroShowcase.module.css';

const SLIDE = [styles.sl1, styles.sl2, styles.sl3];
const BAR = [styles.gb1, styles.gb2, styles.gb3];

interface Props {
  city: string;
  vehicles: VehicleSummary[] | undefined;
  onOpen: () => void;
}

/** Hero card (`.show`): three available vehicles rotating every 4 s, with progress bars. Hover pauses it. */
export function HeroShowcase({ city, vehicles, onOpen }: Props) {
  const money = useMoney();
  const slides = vehicles ? pickShowcase(vehicles) : [];
  const rotating = slides.length === 3;
  return (
    <button
      type="button"
      className={styles.show}
      onClick={onOpen}
      aria-label={`Voir les véhicules disponibles à ${city}`}
    >
      <span className={styles.head}>
        <span className={styles.live}>
          <span className={clsx(styles.dot, 'm-live')} />
          Disponibles maintenant · {city}
        </span>
        {rotating && (
          <span className={styles.bars} aria-hidden="true">
            {BAR.map((cls) => (
              <span key={cls} className={styles.bar}>
                <span className={cls} />
              </span>
            ))}
          </span>
        )}
      </span>
      <span className={styles.slides}>
        {slides.length === 0 && (
          <span className={styles.slide}>
            <Skeleton className={styles.stageSk} width="auto" height={186} radius={22} />
          </span>
        )}
        {(rotating ? slides : slides.slice(0, 1)).map((v, i) => {
          const badge = showcaseBadge(v);
          return (
            <span key={v.id} className={clsx(styles.slide, rotating && SLIDE[i])}>
              <span className={styles.stage}>
                <img src={v.image} alt={v.name} />
              </span>
              <span className={styles.info}>
                <span className={styles.top}>
                  <span className={styles.nameBox}>
                    <b className={clsx('t-display', styles.name)}>{v.name}</b>
                    <span className="t-small t-muted">
                      {v.transmission} · {v.fuel} · {v.seats} places
                    </span>
                  </span>
                  {badge && <Pill tone={badge.tone}>{badge.label}</Pill>}
                </span>
                <span className={styles.bottom}>
                  <span>
                    <b className={clsx('t-display', styles.price)}>{money(v.pricePerDay)}</b>
                    <span className="t-small t-muted"> / jour</span>
                  </span>
                  <span className={styles.see}>
                    Voir
                    <Icon name="arrowRight" size={16} strokeWidth={2.2} />
                  </span>
                </span>
              </span>
            </span>
          );
        })}
      </span>
      <span className={styles.note}>
        <span className={styles.noteIc}>
          <Icon name="lock" size={17} strokeWidth={2} />
        </span>
        <span className={styles.noteText}>
          <b>Carte pré-autorisée</b>, débitée seulement quand l'agence confirme
        </span>
      </span>
    </button>
  );
}
