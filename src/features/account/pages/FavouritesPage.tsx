import clsx from 'clsx';
import { paths, resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Skeleton } from '@/design-system';
import { useFavourites, useSession } from '@/services/queries';
import { FavouritesGate } from '../components/favourites/FavouritesGate';
import { favouritesLabel } from '../components/favourites/favouritesLabel';
import styles from './FavouritesPage.module.css';

/** Favourites (screen 11): saved vehicles (and experiences), empty state, sign-in gate for guests. */
export default function FavouritesPage() {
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
          title="Impossible de charger vos favoris"
          actions={
            <Button size="sm" onClick={() => void favourites.refetch()}>
              Réessayer
            </Button>
          }
        >
          Vérifiez votre connexion, puis réessayez.
        </EmptyState>
      );
    if (data.vehicles.length === 0 && data.experiences.length === 0)
      return (
        <EmptyState
          icon="heart"
          title="Aucun favori pour l'instant"
          actions={
            <ButtonLink size="sm" to={resultsUrl(search)}>
              Explorer les véhicules
            </ButtonLink>
          }
        >
          Touchez le cœur d'un véhicule pour le retrouver ici.
        </EmptyState>
      );
    return (
      <>
        {data.vehicles.length > 0 && (
          <section aria-labelledby={both ? 'fav-vehicles' : undefined}>
            {both && (
              <h2 id="fav-vehicles" className={clsx('t-display', styles.sub)}>
                Véhicules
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
                Expériences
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
      <Seo title="Vos favoris" description="Les véhicules et expériences que vous avez enregistrés sur Cardnd." path={paths.favourites} noindex />
      <div className={styles.head}>
        <h1 className="t-display">
          Vos <span className="t-serif">favoris</span>
        </h1>
        {user &&
          (data ? <span className="t-muted">{favouritesLabel(data)}</span> : <Skeleton width={170} height={20} />)}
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
