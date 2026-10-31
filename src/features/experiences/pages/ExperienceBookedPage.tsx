import clsx from 'clsx';
import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton } from '@/design-system';
import { useBooking, useSession } from '@/services/queries';
import { ExperienceVoucher } from '../components/ExperienceVoucher';
import { downloadBookingIcs } from '@/lib/ics';
import styles from './ExperienceBookedPage.module.css';

/** Experience booked (screen 17): confirmation, voucher, add to calendar, cars cross-link. */
export default function ExperienceBookedPage() {
  const { id = '' } = useParams();
  const booking = useBooking(id);
  const { data: user } = useSession();
  useShell({ title: 'Réservation confirmée' });

  if (id && booking.isPending) return <BookedSkeleton />;
  const b = booking.data;
  if (!b) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <EmptyState
          icon="search"
          title="Réservation introuvable"
          actions={
            <ButtonLink size="sm" to={paths.experiences}>
              Voir les expériences
            </ButtonLink>
          }
        >
          Retrouvez toutes vos réservations dans Mes voyages.
        </EmptyState>
      </div>
    );
  }

  const confirmed = b.status === 'confirmed';
  const firstName = user?.name.split(' ')[0];
  const city = b.city.split(' – ')[0];

  return (
    <div className="l-wrap m-page">
      <div className={styles.hero}>
        <div className={styles.copy}>
          <div className={styles.titleRow}>
            <div className={styles.radar}>
              <span className={styles.core}>
                <Icon name="check" size={30} strokeWidth={3} />
              </span>
            </div>
            <div>
              <Pill tone={confirmed ? 'saffron' : 'warn'}>
                {confirmed ? 'Paiement effectué' : 'Confirmation en cours'}
              </Pill>
              <h1 className={clsx('t-display t-h2', styles.title)}>
                C’est réservé{firstName ? ', ' : '.'}
                {firstName && <span className="t-serif">{firstName}.</span>}
              </h1>
            </div>
          </div>
          <p className={clsx('t-lead', styles.lead)}>
            {user ? `Votre bon a été envoyé à ${user.email}.` : 'Votre bon a été envoyé par e-mail.'} Présentez-le à
            votre guide le jour J.
          </p>

          <div className={styles.cross}>
            <Icon name="car" size={22} strokeWidth={1.9} />
            <span className={styles.crossText}>
              <b>Besoin d’une voiture sur place ?</b> Louez auprès d’agences vérifiées à {city}, au prix affiché.
            </span>
            <ButtonLink variant="lime" size="sm" to={paths.home}>
              Louer une voiture
            </ButtonLink>
          </div>

          <div className={styles.actions}>
            <ButtonLink to={paths.trips}>Mes voyages</ButtonLink>
            <ButtonLink variant="ghost" to={paths.experiences}>
              Autres expériences
            </ButtonLink>
            <Button variant="ghost" onClick={() => downloadBookingIcs(b)}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              Ajouter au calendrier
            </Button>
          </div>
        </div>

        <ExperienceVoucher booking={b} />
      </div>
    </div>
  );
}

function BookedSkeleton() {
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement de la réservation">
      <div className={styles.hero}>
        <div className={styles.copy}>
          <div className={styles.titleRow}>
            <Skeleton width={120} height={120} radius={60} />
            <Skeleton width={320} height={70} radius={10} />
          </div>
          <Skeleton className={styles.lead} width="80%" height={52} radius={8} />
          <Skeleton className={styles.skCross} height={78} radius={22} />
        </div>
        <Skeleton height={380} radius={30} />
      </div>
    </div>
  );
}
