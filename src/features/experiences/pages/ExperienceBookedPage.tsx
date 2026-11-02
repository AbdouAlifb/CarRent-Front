import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { Seo } from '@/components/seo/Seo';
import { SupportLinks } from '@/components/support/SupportLinks';
import { Alert, Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { useVoucherDownload } from '@/features/account/components/trips/useVoucherDownload';
import { downloadBookingIcs } from '@/lib/ics';
import { bookingHelpMessage } from '@/lib/support';
import type { Booking } from '@/services/domain';
import { useBooking, useFinalizePayment, useResendTickets, useSession } from '@/services/queries';
import { ExperienceVoucher } from '../components/ExperienceVoucher';
import styles from './ExperienceBookedPage.module.css';

/**
 * Experience booked (screen 17): confirmation, voucher (QR, reference, PIN), voucher PDF, provider tickets
 * (resend), add to calendar, cars cross-link. After a bank redirect (3-D Secure) Stripe comes back here with
 * `payment_intent`: the payment is finalised once.
 */
export default function ExperienceBookedPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const booking = useBooking(id);
  const { data: user } = useSession();
  useShell({ title: 'Réservation confirmée' });
  const seo = <Seo title="Expérience réservée" path={paths.experienceBooked(id)} noindex />;

  // Return from a bank redirect: `payment_intent` + `redirect_status` (Stripe), finalised once.
  const finalize = useFinalizePayment();
  const intent = params.get('payment_intent');
  const redirected = params.get('redirect_status');
  const done = useRef(false);
  useEffect(() => {
    if (!intent || done.current) return;
    done.current = true;
    const clean = () =>
      setParams(
        (p) => {
          for (const k of ['payment_intent', 'payment_intent_client_secret', 'redirect_status']) p.delete(k);
          return p;
        },
        { replace: true },
      );
    if (redirected === 'succeeded') finalize.mutate(intent, { onSettled: clean });
    else clean();
  }, [intent, redirected, finalize, setParams]);

  if (id && booking.isPending)
    return (
      <>
        {seo}
        <BookedSkeleton />
      </>
    );
  const b = booking.data;
  if (!b) {
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {seo}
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
  const firstName = (b.driverName ?? user?.name)?.split(' ')[0];
  const city = b.city.split(' – ')[0];
  const email = user?.email;

  return (
    <div className="l-wrap m-page">
      {seo}
      <div className={styles.hero}>
        <div className={styles.copy}>
          <div className={styles.titleRow}>
            <div className={styles.radar}>
              <span className={styles.core}>
                <Icon name="check" size={30} strokeWidth={3} />
              </span>
            </div>
            <div>
              <Pill tone={confirmed ? 'saffron' : 'warn'}>{confirmed ? 'Paiement effectué' : 'Confirmation en cours'}</Pill>
              <h1 className={clsx('t-display t-h2', styles.title)}>
                C’est réservé{firstName ? ', ' : '.'}
                {firstName && <span className="t-serif">{firstName}.</span>}
              </h1>
            </div>
          </div>
          <p className={clsx('t-lead', styles.lead)}>
            {confirmed
              ? `${email ? `Votre bon a été envoyé à ${email}.` : 'Votre bon a été envoyé par e-mail.'} Présentez-le à votre guide le jour J.`
              : `Votre carte est pré-autorisée. Le prestataire confirme votre réservation : le débit a lieu à ce moment et votre bon vous est envoyé${email ? ` à ${email}` : ' par e-mail'}.`}
          </p>

          <Tickets booking={b} />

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

          {/* Support contacts (Decision 27): the legacy page's placeholder phone is gone (P14). */}
          <div className={styles.help}>
            <b>Besoin d’aide ?</b>
            <SupportLinks whatsappText={bookingHelpMessage(b.ref)} />
          </div>
        </div>

        <div className={styles.voucherCol}>
          <ExperienceVoucher booking={b} />
          <VoucherPdf booking={b} />
        </div>
      </div>
    </div>
  );
}

/** «Télécharger le bon (PDF)» once the provider confirmed (the voucher is issued then). */
function VoucherPdf({ booking: b }: { booking: Booking }) {
  const { download, pending } = useVoucherDownload();
  if (!b.voucherPdf) return null;
  return (
    <button type="button" className={styles.pdf} disabled={pending === b.id} onClick={() => download(b.id)}>
      <Icon name="qr" size={16} strokeWidth={2} />
      {pending === b.id ? 'Téléchargement…' : 'Télécharger le bon (PDF)'}
    </button>
  );
}

/** The provider's entry tickets, when it issued some (API-ACT-15: resend at most once a minute). */
function Tickets({ booking: b }: { booking: Booking }) {
  const resend = useResendTickets();
  const toast = useToast();
  const t = b.tickets;
  if (t?.status !== 'issued') return null;
  return (
    <Alert tone="ok" icon="mail" className={styles.tickets}>
      <b>Vos billets d’entrée sont prêts.</b>{' '}
      {t.confirmedStartTime ? `Heure confirmée : ${t.confirmedStartTime}. ` : ''}
      {t.documents.length > 0 && (
        <span className={styles.docs}>
          {t.documents.map((d) => (
            <a key={d.url} href={d.url} target="_blank" rel="noreferrer">
              {d.title}
            </a>
          ))}
        </span>
      )}
      {t.instructions && <span className={styles.ticketNote}>{t.instructions}</span>}
      <Button
        variant="ghost"
        size="sm"
        className={styles.resend}
        loading={resend.isPending}
        onClick={() =>
          resend.mutate(b.id, {
            onSuccess: () => toast.show('Billets renvoyés par e-mail'),
            onError: (e) => toast.show(e.message),
          })
        }
      >
        Renvoyer les billets par e-mail
      </Button>
    </Alert>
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
