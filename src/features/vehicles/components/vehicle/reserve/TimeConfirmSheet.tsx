import clsx from 'clsx';
import { useFormat, useMoney } from '@/app/state/preferences';
import { Alert, Button, Icon, Pill, SelectField, Sheet } from '@/design-system';
import { ns, useT } from '@/i18n';
import { today } from '@/lib/clock';
import { addMinutes, billableDays, EXTRA_DAY_GRACE_MINUTES, isLateReturn, TIME_SLOTS } from '@/lib/rental';
import type { Quote, Vehicle, VehicleSearch } from '@/services/domain';
import { messages } from '../../../i18n';
import { firstOpenSlot, isPastSlot, minStayMessage, moveToTomorrow, pickupSlots } from './reserveRules';
import styles from './ReserveSheets.module.css';

interface Props {
  vehicle: Vehicle;
  search: VehicleSearch;
  apply: (patch: Partial<VehicleSearch>) => void;
  quote: Quote | undefined;
  minDays: number;
  /** The availability check is running. */
  checking: boolean;
  error: string | null;
  onClose: () => void;
  onContinue: () => void;
}

/**
 * «Confirmez vos horaires» (AV-04): the dates, the pickup and return times (today: only the slots still
 * ahead, AV-08), the billable days with the server's 2 h rule, and the minimum stay (AV-03).
 */
export function TimeConfirmSheet({
  vehicle,
  search,
  apply,
  quote,
  minDays,
  checking,
  error,
  onClose,
  onContinue,
}: Props) {
  const money = useMoney();
  const f = useFormat();
  const t = useT(messages);
  const tc = useT(ns.common);
  const now = today();
  const days = billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const late = isLateReturn(search.pickupTime, search.returnTime);
  const graceAt = addMinutes(search.pickupTime, EXTRA_DAY_GRACE_MINUTES);
  const slots = pickupSlots(search.start, now);
  const noSlotToday = firstOpenSlot(search.start, now) === null;
  const past = isPastSlot(search.start, search.pickupTime, now);
  const minMessage = minStayMessage(days, minDays, t);
  const blocked = !!minMessage || past;
  const withCurrent = (list: string[], v: string) => (list.includes(v) ? list : [...list, v].sort());

  return (
    <Sheet
      open
      size="md"
      onClose={onClose}
      eyebrow={vehicle.name}
      title={t('times.title')}
      footer={
        <>
          <div className={styles.footSum}>
            <b className="t-display">{quote ? money(quote.total) : '—'}</b>
            <span className="t-small t-muted">
              {quote?.isEstimate
                ? t.rich('times.daysEstimate', { days: f.days(quote.days) })
                : f.days(quote?.days ?? days)}
            </span>
          </div>
          <Button onClick={onContinue} disabled={blocked} loading={checking}>
            {tc('continue')}
            {!checking && <Icon name="arrowRight" size={18} strokeWidth={2.2} />}
          </Button>
        </>
      }
    >
      <div className={styles.when}>
        <div className={styles.whenBox}>
          <small>{t('search.pickup')}</small>
          <b>{f.dayLong(search.start)}</b>
          <SelectField
            label={t('times.pickupTime')}
            value={search.pickupTime}
            onChange={(e) => apply({ pickupTime: e.target.value })}
          >
            {withCurrent(TIME_SLOTS, search.pickupTime).map((t) => (
              <option key={t} value={t} disabled={slots.find((s) => s.value === t)?.disabled ?? past}>
                {t}
              </option>
            ))}
          </SelectField>
        </div>
        <div className={styles.whenBox}>
          <small>{t('search.return')}</small>
          <b>{f.dayLong(search.end)}</b>
          <SelectField
            label={t('times.returnTime')}
            value={search.returnTime}
            onChange={(e) => apply({ returnTime: e.target.value })}
          >
            {withCurrent(TIME_SLOTS, search.returnTime).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      <div className={styles.dur}>
        <span>{t('times.billed')}</span>
        <span className={styles.durVal}>
          {late && <Pill tone="warn">{t('times.extraDay')}</Pill>}
          <b>{f.days(days)}</b>
        </span>
      </div>
      <p className={clsx(styles.grace, late ? styles.graceWarn : styles.graceOk)}>
        <Icon name="clock" size={16} strokeWidth={2} />
        <span>{late ? t('times.graceLate', { time: graceAt }) : t('times.graceOk', { time: graceAt })}</span>
      </p>

      {noSlotToday ? (
        <Alert tone="warn" className={styles.mt12}>
          {t('times.noSlot')}{' '}
          <Button size="sm" variant="ghost" onClick={() => apply(moveToTomorrow(search.start, search.end, now))}>
            {t('times.tomorrow')}
          </Button>
        </Alert>
      ) : (
        past && (
          <Alert tone="warn" className={styles.mt12}>
            {t.rich('times.past', { time: firstOpenSlot(search.start, now) ?? '' })}
          </Alert>
        )
      )}
      {minMessage && (
        <Alert tone="error" className={styles.mt12}>
          {minMessage}
        </Alert>
      )}
      {error && (
        <Alert tone="error" className={styles.mt12}>
          {error}
        </Alert>
      )}
    </Sheet>
  );
}
