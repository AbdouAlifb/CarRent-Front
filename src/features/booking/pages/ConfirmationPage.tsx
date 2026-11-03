import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { useFormat, useMoney } from '@/app/state/preferences';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { cityShort } from '@/features/vehicles/components/labels';
import { PriceRow } from '@/components/pricing/PriceLines';
import { Seo } from '@/components/seo/Seo';
import { SupportLinks } from '@/components/support/SupportLinks';
import { ns, useT } from '@/i18n';
import { bookingHelpMessage } from '@/lib/support';
import { ApiError } from '@/services';
import type { Booking, User } from '@/services/domain';
import { useBooking, useCrossSellExperiences, usePlatformConfig, useSession } from '@/services/queries';
import { Panel } from '../components/CheckoutSection';
import { downloadBookingIcs } from '@/lib/ics';
import { Radar, Timeline, type TimelineStep } from '../components/confirmation/ConfirmationStatus';
import { Voucher } from '../components/confirmation/Voucher';
import { messages } from '../i18n';
import styles from './ConfirmationPage.module.css';

/** «Demande envoyée» → «Réservation confirmée» (screens 08, 09). The booking is polled while pending. */
export default function ConfirmationPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  const t = useT(messages);
  return (
    <>
      <Seo title={t('seo.confirmation')} path="/pages/booking-success" noindex />
      {id ? <BookingConfirmation id={id} /> : <NoBooking />}
    </>
  );
}

function NoBooking() {
  const t = useT(messages);
  useShell({ title: t('title.booking') });
  return <Missing />;
}

function BookingConfirmation({ id }: { id: string }) {
  const booking = useBooking(id);
  const user = useSession().data ?? null;
  const confirmed = booking.data?.status === 'confirmed';
  const t = useT(messages);
  const tc = useT(ns.common);
  const ts = useT(ns.shell);
  useShell({
    title: booking.isError ? t('title.booking') : confirmed ? t('title.confirmed') : ts('title.requestSent'),
  });

  // Tell the user when the agency answers while the page is open.
  const toast = useToast();
  const prev = useRef(booking.data?.status);
  useEffect(() => {
    const status = booking.data?.status;
    if (prev.current === 'pending' && status === 'confirmed') toast.show(t('toast.agencyConfirmed'));
    prev.current = status;
  }, [booking.data?.status, toast, t]);

  if (booking.isPending) return <ConfirmationSkeleton />;
  if (booking.isError) {
    if (booking.error instanceof ApiError && booking.error.code === 'not_found') return <Missing />;
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        <EmptyState
          icon="alert"
          title={t('booking.error')}
          actions={<Button onClick={() => void booking.refetch()}>{tc('retry')}</Button>}
        >
          {t('conf.errorText')}
        </EmptyState>
      </div>
    );
  }
  return <ConfirmationView booking={booking.data} user={user} />;
}

function ConfirmationView({ booking: b, user }: { booking: Booking; user: User | null }) {
  const money = useMoney();
  const f = useFormat();
  const t = useT(messages);
  const toast = useToast();
  const confirmed = b.status === 'confirmed';
  const city = cityShort(b.city);
  const firstName = user?.name.trim().split(/\s+/)[0];
  const email = user?.email;
  const today = money(b.payOnline);

  const steps: TimelineStep[] = [
    {
      state: 'done',
      title: t('step.card'),
      sub: confirmed ? t('step.card.charged', { amount: today }) : t('step.card.held', { amount: today }),
    },
    confirmed
      ? { state: 'done', title: t('step.agency.done'), sub: b.agency }
      : { state: 'now', title: t('step.agency.now'), sub: t('step.agency.nowSub') },
    {
      state: confirmed ? 'done' : 'todo',
      title: t('step.voucher'),
      sub: confirmed ? (email ? t('step.voucher.sentTo', { ref: b.ref, email }) : b.ref) : t('step.voucher.todo'),
    },
    {
      state: 'todo',
      title: t('step.pickup'),
      sub: t('step.pickup.sub', { day: f.dayShort(b.start), time: b.pickupTime }),
    },
  ];

  const addToCalendar = () => {
    downloadBookingIcs(b);
    toast.show(t('toast.calendar'));
  };

  return (
    <div className="l-wrap m-page">
      <div className={styles.conf}>
        <div className={styles.main}>
          <div className={styles.hero}>
            <Radar confirmed={confirmed} />
            <div className={styles.heroText}>
              <Pill tone={confirmed ? 'lime' : 'mint'}>
                {confirmed ? t('conf.pill.confirmed') : t('conf.pill.live')}
              </Pill>
              <h1 className={clsx('t-display t-h2', styles.title)} aria-live="polite">
                {firstName
                  ? t.rich(confirmed ? 'conf.title.confirmedNamed' : 'conf.title.pendingNamed', {
                      name: firstName,
                      serif: (c) => <span className="t-serif">{c}</span>,
                    })
                  : t(confirmed ? 'conf.title.confirmed' : 'conf.title.pending')}
              </h1>
            </div>
          </div>
          <p className={clsx('t-lead', styles.lead)}>
            {confirmed
              ? t('conf.lead.confirmed', { city, amount: today })
              : email
                ? t('conf.lead.pendingEmail', { city, email })
                : t('conf.lead.pending', { city })}
          </p>
          <Timeline steps={steps} />
          <div className={styles.ctas}>
            <ButtonLink to={paths.trips}>{t('conf.viewBooking')}</ButtonLink>
            <Button variant="ghost" onClick={addToCalendar}>
              <Icon name="calendar" size={18} strokeWidth={1.9} />
              {t('conf.addCalendar')}
            </Button>
          </div>
        </div>

        <aside className={styles.aside} aria-label={t('conf.voucher')}>
          <Voucher booking={b} />
          <Panel className={styles.facts}>
            <div className={styles.lines}>
              <PriceRow label={t('fact.duration')} value={f.days(b.days)} />
              {user && <PriceRow label={t('fact.driver')} value={user.name} />}
              <PriceRow label={t('fact.total')} value={money(b.total)} />
              <PriceRow label={confirmed ? t('fact.charged') : t('fact.held')} value={today} />
              <PriceRow
                label={t('fact.remaining')}
                value={money(b.payAtPickup ?? Math.max(0, b.total - b.payOnline))}
              />
              <PriceRow label={t('fact.deposit')} value={money(b.deposit)} />
            </div>
          </Panel>
          <Panel className={styles.help}>
            <div>
              <b>{t('help.title')}</b>
              <span className="t-small t-muted">{t('help.text')}</span>
            </div>
            {/* The legacy success page's phone and WhatsApp links (no chat button, F13), plus the e-mail (P14). */}
            <SupportLinks whatsappText={bookingHelpMessage(b.ref)} />
          </Panel>
        </aside>
      </div>

      <ExperiencesRow city={city} from={b.start} to={b.end} />
    </div>
  );
}

/**
 * «Complétez votre séjour.»: three experiences of the booking's city with a departure during the stay
 * (API-ACT-16 cross-sell, real data, no discount claim). Only when activities are on; hidden when none.
 */
function ExperiencesRow({ city, from, to }: { city: string; from: string; to: string }) {
  const config = usePlatformConfig().data;
  const experiences = useCrossSellExperiences({ city, from, to, limit: 3 }, !!config?.activitiesEnabled);
  const t = useT(messages);
  if (!config?.activitiesEnabled || experiences.isError || (experiences.isSuccess && experiences.data.length === 0))
    return null;
  return (
    <section className="l-section" aria-labelledby="conf-exp">
      <div className="l-section-head">
        <div>
          <span className={clsx('t-eyebrow', styles.expEyebrow)}>{t.rich('exp.eyebrow', { city })}</span>
          <h2 id="conf-exp" className={clsx('t-display t-h2', styles.expTitle)}>
            {t.rich('exp.title', { serif: (c) => <span className={clsx('t-serif', styles.expSerif)}>{c}</span> })}
          </h2>
        </div>
        <ButtonLink variant="ghost" size="sm" to={paths.experiences}>
          {t('exp.all')}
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
  const t = useT(messages);
  return (
    <div className={clsx('l-wrap m-page', styles.state)}>
      <EmptyState
        icon="search"
        title={t('booking.missing')}
        actions={<ButtonLink to={paths.home}>{t('missing.home')}</ButtonLink>}
      >
        {t('missing.text')}
      </EmptyState>
    </div>
  );
}

function ConfirmationSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap" aria-busy="true" aria-label={t('booking.loading')}>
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
