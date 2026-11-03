import clsx from 'clsx';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { paths, resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Skeleton } from '@/design-system';
import { carCityOf } from '@/features/landing/cities';
import { ns, useT } from '@/i18n';
import { useDestinations } from '@/services/queries';
import { messages } from '../../i18n';
import { SectionError } from '../SectionError';
import styles from './Destinations.module.css';

/** Soft tints for the destination tiles without a photo, by position. */
const DEST_BG = ['#EAF1EC', '#F4F0E7', '#EDEFF5', '#EDF3E3', '#F3F1EF', '#E8EEF0', '#F1EEE6'];

/**
 * «Partout où vous atterrissez.»: city tiles (the first one large). A city with a landing page opens it (Decision 109),
 * the others open the results in that city.
 */
export function Destinations({ headingClassName }: { headingClassName?: string }) {
  const { search } = useVehicleSearch();
  const { data, isPending, isError, refetch } = useDestinations();
  const t = useT(messages);
  const tl = useT(ns.labels);
  const landingOrResults = (city: string) => {
    const landing = carCityOf(city);
    return landing && search.kind === 'car' ? paths.carCity(landing.slug) : resultsUrl({ ...search, city });
  };

  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className="t-eyebrow">{t('destinations.eyebrow')}</span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            {t.rich('destinations.title', { serif: (c) => <span className="t-serif">{c}</span> })}
          </h2>
        </div>
        <span className="t-small t-muted">{t('destinations.hint')}</span>
      </div>
      {isError ? (
        <SectionError title={t('destinations.error')} onRetry={() => void refetch()} />
      ) : (
        <div className={styles.dests}>
          {isPending &&
            Array.from({ length: 9 }, (_, i) => (
              <div key={i} className={clsx(i === 0 && styles.big)}>
                <Skeleton height="100%" radius={26} />
              </div>
            ))}
          {data?.map((d, i) => (
            <Link
              key={d.city}
              to={landingOrResults(d.city)}
              className={clsx(styles.dest, 'm-lift', i === 0 && styles.big, d.image && styles.photo)}
              style={d.image ? undefined : ({ '--dest-bg': DEST_BG[i % DEST_BG.length] } as CSSProperties)}
            >
              {d.image && (
                <>
                  <img
                    className="m-lift-photo"
                    src={d.image}
                    srcSet={d.imageSrcSet}
                    sizes={i === 0 ? '(max-width: 900px) 100vw, 50vw' : '(max-width: 900px) 50vw, 25vw'}
                    alt={d.imageAlt ?? ''}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className={styles.shade} />
                </>
              )}
              <span className={clsx('t-mono', styles.code)}>{d.code}</span>
              <b className="t-display">{d.city}</b>
              <span className={styles.count}>{tl.rich('city.vehicles', { count: d.vehicles })}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
