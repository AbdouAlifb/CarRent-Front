import clsx from 'clsx';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Skeleton } from '@/design-system';
import { useDestinations } from '@/services/queries';
import { SectionError } from '../SectionError';
import styles from './Destinations.module.css';

/** Soft tints for the destination tiles without a photo, by position. */
const DEST_BG = ['#EAF1EC', '#F4F0E7', '#EDEFF5', '#EDF3E3', '#F3F1EF', '#E8EEF0', '#F1EEE6'];

/** «Partout où vous atterrissez.»: city tiles (the first one large); a tile opens the results in that city. */
export function Destinations({ headingClassName }: { headingClassName?: string }) {
  const navigate = useNavigate();
  const { search } = useVehicleSearch();
  const { data, isPending, isError, refetch } = useDestinations();

  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className="t-eyebrow">Destinations</span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            Partout où vous <span className="t-serif">atterrissez.</span>
          </h2>
        </div>
        <span className="t-small t-muted">Nombre de véhicules disponibles par ville</span>
      </div>
      {isError ? (
        <SectionError title="Impossible de charger les destinations" onRetry={() => void refetch()} />
      ) : (
        <div className={styles.dests}>
          {isPending &&
            Array.from({ length: 9 }, (_, i) => (
              <div key={i} className={clsx(i === 0 && styles.big)}>
                <Skeleton height="100%" radius={26} />
              </div>
            ))}
          {data?.map((d, i) => (
            <button
              key={d.city}
              type="button"
              className={clsx(styles.dest, 'm-lift', i === 0 && styles.big, d.image && styles.photo)}
              style={d.image ? undefined : ({ '--dest-bg': DEST_BG[i % DEST_BG.length] } as CSSProperties)}
              onClick={() => navigate(resultsUrl({ ...search, city: d.city }))}
            >
              {d.image && (
                <>
                  <img className="m-lift-photo" src={d.image} alt={d.imageAlt ?? ''} />
                  <span className={styles.shade} />
                </>
              )}
              <span className={clsx('t-mono', styles.code)}>{d.code}</span>
              <b className="t-display">{d.city}</b>
              <span className={styles.count}>{d.vehicles} véhicules</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
