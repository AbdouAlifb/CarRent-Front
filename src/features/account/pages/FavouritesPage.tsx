import clsx from 'clsx';
import { paths, resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useFavourites, useSession } from '@/services/queries';
import { FavouritesGate } from '../components/favourites/FavouritesGate';
import { favouritesLabel } from '../components/favourites/favouritesLabel';
import { messages } from '../i18n';
import styles from './FavouritesPage.module.css';

/** Favourites (screen 11): saved vehicles (and experiences), empty state, sign-in gate for guests. */
export default function FavouritesPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const session = useSession();
  const user = session.data;
  const favourites = useFavourites(!!user);
  const { search } = useVehicleSearch();
  const data = favourites.data;
  const both = !!data && data.vehicles.length > 0 && data.experiences.length > 0;

  const body = () => {
    if (session.isPending || (user && favourites.isPending)) return <GridSkeleton />;
    if (!user) return <FavouritesGate />;
    if (favourites.isError || !data)
      return (
        <EmptyState
          icon="alert"
          title={t('favourites.error')}
          actions={
            <Button size="sm" onClick={() => void favourites.refetch()}>
              {tc('retry')}
            </Button>
          }
        >
          {t('checkConnection')}
        </EmptyState>
      );
    if (data.vehicles.length === 0 && data.experiences.length === 0)
      return (
        <EmptyState
          icon="heart"
          title={t('favourites.empty.title')}
          actions={
            <ButtonLink size="sm" to={resultsUrl(search)}>
              {t('exploreVehicles')}
            </ButtonLink>
          }
        >
          {t('favourites.empty.text')}
        </EmptyState>
      );
    return (
      <>
        {data.vehicles.length > 0 && (
          <section aria-labelledby={both ? 'fav-vehicles' : undefined}>
            {both && (
              <h2 id="fav-vehicles" className={clsx('t-display', styles.sub)}>
                {tc('vehicles')}
              </h2>
            )}
            <div className={styles.vgrid}>
              {data.vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          </section>
        )}
        {data.experiences.length > 0 && (
          <section aria-labelledby={both ? 'fav-experiences' : undefined} className={clsx(both && styles.next)}>
            {both && (
              <h2 id="fav-experiences" className={clsx('t-display', styles.sub)}>
                {tc('experiences')}
              </h2>
            )}
            <div className={styles.egrid}>
              {data.experiences.map((e) => (
                <ExperienceCard key={e.id} experience={e} />
              ))}
            </div>
          </section>
        )}
      </>
    );
  };

  return (
    <div className="l-wrap m-page">
      <Seo title={t('favourites.seoTitle')} description={t('favourites.seoDescription')} path={paths.favourites} noindex />
      <div className={styles.head}>
        <h1 className="t-display">
          {t.rich('favourites.heading', { serif: (c) => <span className="t-serif">{c}</span> })}
        </h1>
        {user &&
          (data ? <span className="t-muted">{favouritesLabel(data, t)}</span> : <Skeleton width={170} height={20} />)}
      </div>
      {body()}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className={styles.vgrid} aria-busy="true">
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className={styles.cardSk}>
          <Skeleton height="100%" radius={26} />
        </div>
      ))}
    </div>
  );
}
