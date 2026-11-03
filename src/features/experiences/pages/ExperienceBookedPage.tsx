import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { Seo } from '@/components/seo/Seo';
import { SupportLinks } from '@/components/support/SupportLinks';
import { Alert, Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { useVoucherDownload } from '@/features/account/components/trips/useVoucherDownload';
import { useT } from '@/i18n';
import { downloadBookingIcs } from '@/lib/ics';
import { bookingHelpMessage } from '@/lib/support';
import type { Booking } from '@/services/domain';
import { useBooking, useFinalizePayment, useResendTickets, useSession } from '@/services/queries';
import { ExperienceVoucher } from '../components/ExperienceVoucher';
import { messages } from '../i18n';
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
  const t = useT(messages);
  useShell({ title: t('booked.shellTitle') });
  const seo = <Seo title={t('seo.booked')} path={paths.experienceBooked(id)} noindex />;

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
          title={t('booked.notFound')}
          actions={
            <ButtonLink size="sm" to={paths.experiences}>
              {t('seeExperiences')}
            </ButtonLink>
          }
        >
          {t('booked.notFoundText')}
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
              <Pill tone={confirmed ? 'saffron' : 'warn'}>{confirmed ? t('booked.paid') : t('booked.confirming')}</Pill>
              <h1 className={clsx('t-display t-h2', styles.title)}>
                {firstName
                  ? t.rich('booked.titleNamed', {
                      name: firstName,
                      serif: (chunks) => <span className="t-serif">{chunks}</span>,
                    })
                  : t('booked.title')}
              </h1>
            </div>
          </div>
          <p className={clsx('t-lead', styles.lead)}>
            {confirmed
              ? email
                ? t('booked.confirmedTo', { email })
                : t('booked.confirmed')
              : email
                ? t('booked.pendingTo', { email })
                : t('booked.pending')}
          </p>

          <Tickets booking={b} />

          <div className={styles.cross}>
            <Icon name="car" size={22} strokeWidth={1.9} />
            <span className={styles.crossText}>
              {t.rich('booked.cross', { city, b: (chunks) => <b>{chunks}</b> })}
            </span>
            <ButtonLink variant="lime" size="sm" to={paths.home}>
              {t('booked.rentCar')}
            </ButtonLink>
          </div>

          <div className={styles.actions}>
            <ButtonLink to={paths.trips}>{t('booked.trips')}</ButtonLink>
            <ButtonLink variant="ghost" to={paths.experiences}>
              {t('booked.more')}
            </ButtonLink>
            <Button variant="ghost" onClick={() => downloadBookingIcs(b)}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              {t('booked.calendar')}
            </Button>
          </div>

          {/* Support contacts (Decision 27): the legacy page's placeholder phone is gone (P14). */}
          <div className={styles.help}>
            <b>{t('booked.help')}</b>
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
  const t = useT(messages);
  const { download, pending } = useVoucherDownload();
  if (!b.voucherPdf) return null;
  return (
    <button type="button" className={styles.pdf} disabled={pending === b.id} onClick={() => download(b.id)}>
      <Icon name="qr" size={16} strokeWidth={2} />
      {pending === b.id ? t('booked.downloading') : t('booked.download')}
    </button>
  );
}

/** The provider's entry tickets, when it issued some (API-ACT-15: resend at most once a minute). */
function Tickets({ booking: b }: { booking: Booking }) {
  const resend = useResendTickets();
  const toast = useToast();
  const t = useT(messages);
  const tickets = b.tickets;
  if (tickets?.status !== 'issued') return null;
  return (
    <Alert tone="ok" icon="mail" className={styles.tickets}>
      <b>{t('booked.tickets.ready')}</b>{' '}
      {tickets.confirmedStartTime ? t('booked.tickets.time', { time: tickets.confirmedStartTime }) : ''}
      {tickets.documents.length > 0 && (
        <span className={styles.docs}>
          {tickets.documents.map((d) => (
            <a key={d.url} href={d.url} target="_blank" rel="noreferrer">
              {d.title}
            </a>
          ))}
        </span>
      )}
      {tickets.instructions && <span className={styles.ticketNote}>{tickets.instructions}</span>}
      <Button
        variant="ghost"
        size="sm"
        className={styles.resend}
        loading={resend.isPending}
        onClick={() =>
          resend.mutate(b.id, {
            onSuccess: () => toast.show(t('booked.tickets.resent')),
            onError: (e) => toast.show(e.message),
          })
        }
      >
        {t('booked.tickets.resend')}
      </Button>
    </Alert>
  );
}

function BookedSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap m-page" aria-busy="true" aria-label={t('booked.loading')}>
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
