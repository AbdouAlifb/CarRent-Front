import { ButtonLink, EmptyState, Skeleton } from '@/design-system';
import { useSession } from '@/services/queries';
import { AccountGate } from '../components/shared/AccountGate';
import { PageHeader } from '../components/shared/PageHeader';
import { tripsUrl } from '../components/trips/tripsTab';

/**
 * «Mes avis» (no mockup; profile patterns). The services expose no review list yet, so a signed-in
 * user sees the empty state that leads to the trips to rate.
 */
export default function ReviewsPage() {
  const session = useSession();
  return (
    <div className="l-wrap m-page">
      <PageHeader lead="Mes" accent="avis" />
      {session.isPending ? (
        <Skeleton height={260} radius={28} />
      ) : !session.data ? (
        <AccountGate icon="star" title="Vos avis">
          Connectez-vous pour retrouver les avis laissés après vos locations.
        </AccountGate>
      ) : (
        <EmptyState
          icon="star"
          title="Vous n’avez pas encore laissé d’avis"
          actions={
            <ButtonLink size="sm" to={tripsUrl('done')}>
              Voir mes voyages
            </ButtonLink>
          }
        >
          Après une location terminée, notez-la depuis Mes voyages : votre avis aide les autres voyageurs.
        </EmptyState>
      )}
    </div>
  );
}
