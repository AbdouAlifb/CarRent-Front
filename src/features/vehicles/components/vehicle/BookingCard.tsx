import clsx from 'clsx';
import { parseISO } from 'date-fns';
import type { CSSProperties } from 'react';
import { useOverlays } from '@/app/state/overlays';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, Calendar, CalendarLegendItem, Icon, Skeleton, StepButton } from '@/design-system';
import { today, toISODate } from '@/lib/clock';
import { formatDayShort } from '@/lib/format';
import { addMinutes, billableDays, EXTRA_DAY_GRACE_MINUTES, isLateReturn, stepTime } from '@/lib/rental';
import type { Quote, Vehicle, VehicleSearch } from '@/services/domain';
import { longStayMeter } from './longStay';
import { PriceLines } from '@/components/pricing/PriceLines';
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
}: Props) {
  const money = useMoney();
  const overlays = useOverlays();
  const start = pendingStart ?? search.start;
  const unavailable = new Set(vehicle.unavailable);
  const minDay = toISODate(today());

  const pick = (day: Date) => {
    const iso = toISODate(day);
    if (pendingStart === null || iso <= pendingStart) {
      onPendingStart(iso);
      return;
    }
    onPendingStart(null);
    apply({ start: pendingStart, end: iso });
  };

  const days = quote?.days ?? billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const meter = longStayMeter(days);
  const late = isLateReturn(search.pickupTime, search.returnTime);
  const graceAt = addMinutes(search.pickupTime, EXTRA_DAY_GRACE_MINUTES);
  const ppd = quote?.pricePerDay ?? vehicle.pricePerDay;

  return (
    <div className={styles.bk}>
      <div className={styles.head}>
        <div>
          <b className={clsx('t-display', styles.price)}>{money(ppd)}</b>
          <span className="t-muted"> / jour</span>
          {vehicle.tierPricePerDay !== undefined && (
            <span className={clsx('t-small', styles.tier)}>
              Dès {vehicle.tierFromDays ?? 2} jours : {money(vehicle.tierPricePerDay)} / jour
            </span>
          )}
        </div>
        <div className={styles.dep}>
          <span className="t-small t-muted">Caution</span>
          <b>{money(vehicle.deposit)}</b>
        </div>
      </div>

      <div className={styles.dates}>
        <button type="button" aria-haspopup="dialog" onClick={() => overlays.open('vehicleSearch')}>
          <small>Départ</small>
          <b>{formatDayShort(start)}</b>
          <span>{search.pickupTime}</span>
        </button>
        <button type="button" aria-haspopup="dialog" onClick={() => overlays.open('vehicleSearch')}>
          <small>Retour</small>
          <b>{pendingStart ? 'À choisir' : formatDayShort(search.end)}</b>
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
          return iso < minDay || unavailable.has(iso);
        }}
        hint={pendingStart ? 'Choisissez le retour' : 'Touchez une date pour recommencer'}
        legend={
          <>
            <CalendarLegendItem color="#0F4D32">Vos dates</CalendarLegendItem>
            <CalendarLegendItem color="#EDF3E3">Période</CalendarLegendItem>
            <CalendarLegendItem color="#D2DBD5">Déjà réservé</CalendarLegendItem>
          </>
        }
      />

      <div className={styles.hrs}>
        <TimeBox
          label="Départ"
          value={search.pickupTime}
          min={earliestPickup ?? undefined}
          onChange={(pickupTime) => apply({ pickupTime })}
        />
        <TimeBox label="Retour" value={search.returnTime} onChange={(returnTime) => apply({ returnTime })} />
      </div>
      <p className={clsx(styles.grace, late ? styles.graceWarn : styles.graceOk)}>
        <Icon name="clock" size={16} strokeWidth={2} />
        <span>
          {late
            ? `Retour à partir de ${graceAt} : une journée supplémentaire est comptée.`
            : `Retour avant ${graceAt} : aucune journée supplémentaire.`}
        </span>
      </p>

      {minStayMessage && <Alert tone="error">{minStayMessage}</Alert>}
      {conflict !== undefined && (
        <Alert tone="error">
          {conflict
            ? `Ce modèle est déjà réservé le ${formatDayShort(conflict)} : choisissez d’autres dates.`
            : 'Ce modèle n’est pas disponible sur ces dates : choisissez d’autres dates.'}
        </Alert>
      )}

      <div>
        <div className={clsx('t-small', styles.meterHead)}>
          <b>Remise longue durée</b>
          <span className="t-muted">{meter.label}</span>
        </div>
        <div className={styles.meter}>
          <i style={{ '--meter': `${meter.pct}%` } as CSSProperties} />
        </div>
        <p className={clsx('t-small t-muted', styles.meterHint)}>{meter.hint}</p>
      </div>

      {quote ? (
        <PriceLines lines={quote.lines} total={quote.total} estimate={quote.isEstimate} />
      ) : (
        <div className={styles.linesSk} aria-busy="true" aria-label="Calcul du prix">
          <Skeleton height={17} />
          <Skeleton height={17} />
          <Skeleton height={34} />
        </div>
      )}

      <Button block className={styles.book} onClick={onBook} disabled={!!minStayMessage}>
        Réserver
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
      <p className={clsx('t-small t-muted', styles.note)}>Vous ne serez pas encore débité</p>
    </div>
  );
}

function TimeBox({
  label,
  value,
  min,
  onChange,
}: {
  label: 'Départ' | 'Retour';
  value: string;
  /** No slot before this one (today's pickup). */
  min?: string;
  onChange: (v: string) => void;
}) {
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
          label={`${label} plus tôt`}
          disabled={min !== undefined && earlier < min}
          onClick={() => onChange(earlier)}
        />
        <StepButton
          size={34}
          direction="up"
          label={`${label} plus tard`}
          onClick={() => onChange(stepTime(value, 1))}
        />
      </div>
    </div>
  );
}
