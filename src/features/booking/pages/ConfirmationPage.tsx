import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { useMoney } from '@/app/state/preferences';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { cityShort } from '@/features/vehicles/components/labels';
import { PriceRow } from '@/components/pricing/PriceLines';
import { Seo } from '@/components/seo/Seo';
import { SupportLinks } from '@/components/support/SupportLinks';
import { formatDays, formatDayShort } from '@/lib/format';
import { bookingHelpMessage } from '@/lib/support';
import { ApiError } from '@/services';
import type { Booking, User } from '@/services/domain';
import { useBooking, useExperiences, usePlatformConfig, useSession } from '@/services/queries';
import { Panel } from '../components/CheckoutSection';
import { downloadBookingIcs } from '@/lib/ics';
import { Radar, Timeline, type TimelineStep } from '../components/confirmation/ConfirmationStatus';
import { Voucher } from '../components/confirmation/Voucher';
import styles from './ConfirmationPage.module.css';

/** «Demande envoyée» → «Réservation confirmée» (screens 08, 09). The booking is polled while pending. */
export default function ConfirmationPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  return (
    <>
      <Seo title="Votre réservation" path="/pages/booking-success" noindex />
      {id ? <BookingConfirmation id={id} /> : <NoBooking />}
    </>
  );
}

function NoBooking() {
  useShell({ title: 'Réservation' });
  return <Missing />;
}

function BookingConfirmation({ id }: { id: string }) {
  const booking = useBooking(id);
  const user = useSession().data ?? null;
  const confirmed = booking.data?.status === 'confirmed';
  useShell({ title: booking.isError ? 'Réservation' : confirmed ? 'Réservation confirmée' : 'Demande envoyée' });

  // Tell the user when the agency answers while the page is open.
  const toast = useToast();
  const prev = useRef(booking.data?.status);
  useEffect(() => {
    const status = booking.data?.status;
    if (prev.current === 'pending' && status === 'confirmed') toast.show('Une agence a confirmé : votre bon est prêt.');
    prev.current = status;
  }, [booking.data?.status, toast]);

  if (booking.isPending) return <ConfirmationSkeleton />;
  if (booking.isError) {
    if (booking.error instanceof ApiError && booking.error.code === 'not_found') return <Missing />;
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <EmptyState
          icon="alert"
          title="Impossible d’afficher votre réservation"
          actions={<Button onClick={() => void booking.refetch()}>Réessayer</Button>}
        >
          Vérifiez votre connexion, puis réessayez. Votre demande reste enregistrée.
        </EmptyState>
      </div>
    );
  }
  return <ConfirmationView booking={booking.data} user={user} />;
}

function ConfirmationView({ booking: b, user }: { booking: Booking; user: User | null }) {
  const money = useMoney();
  const toast = useToast();
  const confirmed = b.status === 'confirmed';
  const city = cityShort(b.city);
  const firstName = user?.name.trim().split(/\s+/)[0];
  const email = user?.email;
  const today = money(b.payOnline);

  const steps: TimelineStep[] = [
    {
      state: 'done',
      title: 'Carte pré-autorisée',
      sub: confirmed ? `${today} débités à la confirmation` : `${today} bloqués, non débités`,
    },
    confirmed
      ? { state: 'done', title: 'Agence confirmée', sub: b.agency }
      : { state: 'now', title: 'Confirmation d’une agence', sub: 'En cours · le débit n’a lieu qu’à cette étape' },
    {
      state: confirmed ? 'done' : 'todo',
      title: 'Bon de réservation envoyé',
      sub: confirmed ? `${b.ref}${email ? ` · envoyé à ${email}` : ''}` : 'QR code, numéro de réservation et code PIN',
    },
    {
      state: 'todo',
      title: 'Prise en charge',
      sub: `${formatDayShort(b.start)} · ${b.pickupTime} · présentez le bon à l'agence`,
    },
  ];

  const addToCalendar = () => {
    downloadBookingIcs(b);
    toast.show('Ajouté à votre calendrier.');
  };

  return (
    <div className="l-wrap m-page">
      <div className={styles.conf}>
        <div className={styles.main}>
          <div className={styles.hero}>
            <Radar confirmed={confirmed} />
            <div className={styles.heroText}>
              <Pill tone={confirmed ? 'lime' : 'mint'}>
                {confirmed ? 'Confirmée' : 'En direct · recherche d’une agence'}
              </Pill>
              <h1 className={clsx('t-display t-h2', styles.title)} aria-live="polite">
                {confirmed ? 'C’est confirmé' : 'Demande reçue'}
                {firstName ? (
                  <>
                    , <span className="t-serif">{firstName}.</span>
                  </>
                ) : (
                  '.'
                )}
              </h1>
            </div>
          </div>
          <p className={clsx('t-lead', styles.lead)}>
            {confirmed
              ? `Une agence vérifiée de ${city} a accepté votre demande : ${today} ont été débités et votre bon de réservation est prêt.`
              : `Nous transmettons votre demande aux agences vérifiées de ${city}. Dès qu’une agence confirme, vous recevez votre bon par e-mail${email ? ` à ${email}` : ''}.`}
          </p>
          <Timeline steps={steps} />
          <div className={styles.ctas}>
            <ButtonLink to={paths.trips}>Voir ma réservation</ButtonLink>
            <Button variant="ghost" onClick={addToCalendar}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              Ajouter au calendrier
            </Button>
          </div>
        </div>

        <aside className={styles.aside} aria-label="Bon de réservation">
          <Voucher booking={b} />
          <Panel className={styles.facts}>
            <div className={styles.lines}>
              <PriceRow label="Durée" value={formatDays(b.days)} />
              {user && <PriceRow label="Conducteur principal" value={user.name} />}
              <PriceRow label="Total de la location" value={money(b.total)} />
              <PriceRow label={confirmed ? 'Débité à la confirmation' : 'Pré-autorisé sur votre carte'} value={today} />
              <PriceRow
                label="Restant à la prise en charge"
                value={money(b.payAtPickup ?? Math.max(0, b.total - b.payOnline))}
              />
              <PriceRow label="Caution (empreinte ou espèces)" value={money(b.deposit)} />
            </div>
          </Panel>
          <Panel className={styles.help}>
            <div>
              <b>Besoin d'aide ?</b>
              <span className="t-small t-muted">Notre équipe répond à toute question sur votre demande.</span>
            </div>
            {/* The legacy success page's phone and WhatsApp links (no chat button, F13), plus the e-mail (P14). */}
            <SupportLinks whatsappText={bookingHelpMessage(b.ref)} />
          </Panel>
        </aside>
      </div>

      <ExperiencesRow city={city} />
    </div>
  );
}

/** «Complétez votre séjour.»: three experiences (real data, no discount claim). Only when activities are on. */
function ExperiencesRow({ city }: { city: string }) {
  const config = usePlatformConfig().data;
  const experiences = useExperiences(DEFAULT_EXPERIENCE_FILTERS);
  if (!config?.activitiesEnabled || experiences.isError || (experiences.isSuccess && experiences.data.length === 0))
    return null;
  return (
    <section className="l-section" aria-labelledby="conf-exp">
      <div className="l-section-head">
        <div>
          <span className={clsx('t-eyebrow', styles.expEyebrow)}>Expériences à {city}</span>
          <h2 id="conf-exp" className={clsx('t-display t-h2', styles.expTitle)}>
            Complétez votre <span className={clsx('t-serif', styles.expSerif)}>séjour.</span>
          </h2>
        </div>
        <ButtonLink variant="ghost" size="sm" to={paths.experiences}>
          Toutes les expériences
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      </div>
      <div className={styles.egrid}>
        {experiences.data
          ? experiences.data.slice(0, 3).map((e) => <ExperienceCard key={e.id} experience={e} />)
          : [0, 1, 2].map((i) => <Skeleton key={i} height={376} radius={26} />)}
      </div>
    </section>
  );
}

function Missing() {
  return (
    <div className={clsx('l-wrap m-page', styles.state)}>
      <EmptyState
        icon="search"
        title="Réservation introuvable"
        actions={<ButtonLink to={paths.home}>Retour à l'accueil</ButtonLink>}
      >
        Ce lien ne correspond à aucune réservation. Retrouvez vos demandes dans «&nbsp;Mes voyages&nbsp;».
      </EmptyState>
    </div>
  );
}

function ConfirmationSkeleton() {
  return (
    <div className="l-wrap" aria-busy="true" aria-label="Chargement de votre réservation">
      <div className={styles.conf}>
        <div className={styles.main}>
          <div className={styles.hero}>
            <Skeleton width={120} height={120} radius={60} />
            <Skeleton width="min(440px, 60%)" height={52} radius={14} />
          </div>
          <Skeleton className={styles.lead} height={52} />
          <Skeleton className={styles.skTline} height={280} radius={22} />
        </div>
        <div className={styles.aside}>
          <Skeleton height={382} radius={30} />
          <Skeleton height={194} radius={30} />
        </div>
      </div>
    </div>
  );
}
