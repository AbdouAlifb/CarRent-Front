import clsx from 'clsx';
import { parseISO } from 'date-fns';
import type { CSSProperties } from 'react';
import { useOverlays } from '@/app/state/overlays';
import { useFormat, useMoney } from '@/app/state/preferences';
import { Alert, Button, Calendar, CalendarLegendItem, Icon, Skeleton, StepButton } from '@/design-system';
import { ns, useT } from '@/i18n';
import { prerenderToday, today, toISODate } from '@/lib/clock';
import { useHydrated } from '@/lib/hooks/useHydrated';
import { addMinutes, billableDays, EXTRA_DAY_GRACE_MINUTES, isLateReturn, stepTime } from '@/lib/rental';
import { tierSteps } from '@/lib/pricing';
import type { Quote, Vehicle, VehicleSearch } from '@/services/domain';
import { longStayMeter } from './longStay';
import { PriceLines } from '@/components/pricing/PriceLines';
import { messages } from '../../i18n';
import { useBookingOpenUntil } from '../../useBookingWindow';
import { blockedByWindow, resolveOpenUntil, shortDay } from '@/lib/bookingWindow';
import styles from './BookingCard.module.css';

interface Props {
  vehicle: Vehicle;
  search: VehicleSearch;
  apply: (patch: Partial<VehicleSearch>) => void;
  quote: Quote | undefined;
  /** Not available on the chosen period: the first booked day, or '' when the source does not say. */
  conflict: string | undefined;
  /** Start day picked in the calendar while the return day is not chosen yet. */
  pendingStart: string | null;
  onPendingStart: (iso: string | null) => void;
  onBook: () => void;
  /** «Minimum N jours…» when the stay is shorter than the minimum (AV-03): «Réserver» is blocked. */
  minStayMessage?: string | null;
  /** Earliest pickup slot when the start day is today (AV-08). */
  earliestPickup?: string | null;
  /** The long-stay meter: only while the platform gives a long-stay discount (PR-04, `longStayOffered`). */
  showLongStay: boolean;
}

/** Sticky booking card (`.bk`): dates, availability calendar, hours, long-stay meter, quote and «Réserver». */
export function BookingCard({
  vehicle,
  search,
  apply,
  quote,
  conflict,
  pendingStart,
  onPendingStart,
  onBook,
  minStayMessage,
  earliestPickup,
  showLongStay,
}: Props) {
  const money = useMoney();
  const f = useFormat();
  const t = useT(messages);
  const tk = useT(ns.components);
  const overlays = useOverlays();
  const start = pendingStart ?? search.start;
  const unavailable = new Set(vehicle.unavailable);
  // The build day until hydrated (a prerendered vehicle page shows the build day's search, Decision 118).
  const hydrated = useHydrated();
  const minDay = toISODate(hydrated ? today() : prerenderToday());
  // Booking window (2026-12-27): pickup at most N days ahead (the build day's window until hydrated).
  const liveOpenUntil = useBookingOpenUntil();
  const openUntil = hydrated ? liveOpenUntil : resolveOpenUntil(undefined, prerenderToday());

  const pick = (day: Date) => {
    const iso = toISODate(day);
    if (pendingStart === null || iso <= pendingStart) {
      // A day after the booking window can't start a stay (it stays shown inside a chosen range).
      if (blockedByWindow(iso, openUntil, null)) return;
      onPendingStart(iso);
      return;
    }
    onPendingStart(null);
    apply({ start: pendingStart, end: iso });
  };

  const days = quote?.days ?? billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const meter = longStayMeter(days, t);
  const late = isLateReturn(search.pickupTime, search.returnTime);
  const graceAt = addMinutes(search.pickupTime, EXTRA_DAY_GRACE_MINUTES);
  const ppd = quote?.pricePerDay ?? vehicle.pricePerDay;

  return (
    <div className={styles.bk}>
      <div className={styles.head}>
        <div>
          <b className={clsx('t-display', styles.price)}>{money(ppd)}</b>
          <span className="t-muted">{t('perDay')}</span>
          {/* PR-07: every bike price step, «Dès N jours : X / jour». */}
          {tierSteps(vehicle).map((step) => (
            <span key={step.fromDays} className={clsx('t-small', styles.tier)}>
              {t.rich('card.tier', { count: step.fromDays, price: money(step.pricePerDay) })}
            </span>
          ))}
        </div>
        <div className={styles.dep}>
          <span className="t-small t-muted">{t('card.deposit')}</span>
          <b>{money(vehicle.deposit)}</b>
        </div>
      </div>

      <div className={styles.dates}>
        <button type="button" aria-haspopup="dialog" onClick={() => overlays.open('vehicleSearch')}>
          <small>{t('search.pickup')}</small>
          <b>{f.dayShort(start)}</b>
          <span>{search.pickupTime}</span>
        </button>
        <button type="button" aria-haspopup="dialog" onClick={() => overlays.open('vehicleSearch')}>
          <small>{t('search.return')}</small>
          <b>{pendingStart ? t('card.toChoose') : f.dayShort(search.end)}</b>
          <span>{search.returnTime}</span>
        </button>
      </div>

      <Calendar
        className={styles.cal}
        month={parseISO(start)}
        start={parseISO(start)}
        end={pendingStart ? null : parseISO(search.end)}
        onPick={pick}
        isDisabled={(d) => {
          const iso = toISODate(d);
          const inChosenRange = pendingStart === null && iso >= start && iso <= search.end;
          return iso < minDay || unavailable.has(iso) || (!inChosenRange && blockedByWindow(iso, openUntil, pendingStart));
        }}
        hint={pendingStart ? t('calendar.chooseReturn') : t('calendar.restart')}
        legend={
          <>
            <span>{t('window.openUntil', { date: shortDay(openUntil) })}</span>
            <CalendarLegendItem color="#0F4D32">{t('card.yourDates')}</CalendarLegendItem>
            <CalendarLegendItem color="#EDF3E3">{t('card.period')}</CalendarLegendItem>
            <CalendarLegendItem color="#D2DBD5">{t('card.booked')}</CalendarLegendItem>
          </>
        }
      />

      <div className={styles.hrs}>
        <TimeBox
          label={t('search.pickup')}
          value={search.pickupTime}
          min={earliestPickup ?? undefined}
          onChange={(pickupTime) => apply({ pickupTime })}
        />
        <TimeBox
          label={t('search.return')}
          value={search.returnTime}
          onChange={(returnTime) => apply({ returnTime })}
        />
      </div>
      <p className={clsx(styles.grace, late ? styles.graceWarn : styles.graceOk)}>
        <Icon name="clock" size={16} strokeWidth={2} />
        <span>{late ? t('grace.late', { time: graceAt }) : t('grace.ok', { time: graceAt })}</span>
      </p>

      {minStayMessage && <Alert tone="error">{minStayMessage}</Alert>}
      {conflict !== undefined && (
        <Alert tone="error">
          {conflict ? t('card.conflictDay', { day: f.dayShort(conflict) }) : t('card.conflict')}
        </Alert>
      )}

      {showLongStay && (
        <div>
          <div className={clsx('t-small', styles.meterHead)}>
            <b>{t('card.longStay')}</b>
            <span className="t-muted">{meter.label}</span>
          </div>
          <div className={styles.meter}>
            <i style={{ '--meter': `${meter.pct}%` } as CSSProperties} />
          </div>
          <p className={clsx('t-small t-muted', styles.meterHint)}>{meter.hint}</p>
        </div>
      )}

      {quote ? (
        <PriceLines lines={quote.lines} total={quote.total} estimate={quote.isEstimate} />
      ) : (
        <div className={styles.linesSk} aria-busy="true" aria-label={tk('price.loading')}>
          <Skeleton height={17} />
          <Skeleton height={17} />
          <Skeleton height={34} />
        </div>
      )}

      <Button block className={styles.book} onClick={onBook} disabled={!!minStayMessage}>
        {t('reserve.cta')}
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
      <p className={clsx('t-small t-muted', styles.note)}>{t('card.notCharged')}</p>
    </div>
  );
}

function TimeBox({
  label,
  value,
  min,
  onChange,
}: {
  /** «Départ» / «Retour», translated. */
  label: string;
  value: string;
  /** No slot before this one (today's pickup). */
  min?: string;
  onChange: (v: string) => void;
}) {
  const t = useT(messages);
  const earlier = stepTime(value, -1);
  return (
    <div className={styles.hrBox}>
      <div>
        <small>{label}</small>
        <b>{value}</b>
      </div>
      <div className={styles.st}>
        <StepButton
          size={34}
          direction="down"
          label={t('time.earlier', { label })}
          disabled={min !== undefined && earlier < min}
          onClick={() => onChange(earlier)}
        />
        <StepButton
          size={34}
          direction="up"
          label={t('time.later', { label })}
          onClick={() => onChange(stepTime(value, 1))}
        />
      </div>
    </div>
  );
}
