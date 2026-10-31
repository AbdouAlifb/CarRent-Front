import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { Icon, Pill } from '@/design-system';
import type { ExperienceSummary } from '@/services/domain';
import styles from './ExperienceCard.module.css';

interface Props {
  experience: ExperienceSummary;
  className?: string;
}

/** Experience card (`.ec`): photo with category, title, duration · group · difficulty, from-price. */
export function ExperienceCard({ experience: e, className }: Props) {
  const navigate = useNavigate();
  const money = useMoney();
  const unit = e.priceUnit === 'vehicle' ? '/ véhicule' : '/ pers.';
  return (
    <button
      type="button"
      className={clsx(styles.ec, 'm-lift', className)}
      onClick={() => navigate(paths.experience(e.id))}
      aria-label={`${e.title}, dès ${money(e.fromPrice)} ${unit}`}
    >
      <span className={styles.photo}>
        <img className="m-lift-photo" src={e.image} alt={e.imageAlt} loading="lazy" />
        <Pill tone="white" className={styles.cat}>
          {e.category}
        </Pill>
      </span>
      <span className={styles.body}>
        <span className={clsx('t-display', styles.title)}>{e.title}</span>
        <span className={styles.meta}>
          <span>
            <Icon name="clock" size={14} strokeWidth={2} />
            {e.duration}
          </span>
          <span>
            <Icon name="users" size={14} strokeWidth={2} />
            {e.groupLabel}
          </span>
          {e.difficulty && (
            <span>
              <Icon name="bolt" size={14} strokeWidth={2} />
              {e.difficulty}
            </span>
          )}
        </span>
        <span className={styles.price}>
          dès {e.compareAt ? <s className={styles.strike}>{money(e.compareAt)}</s> : null}{' '}
          <b className="t-display">{money(e.fromPrice)}</b> {unit}
        </span>
      </span>
    </button>
  );
}
