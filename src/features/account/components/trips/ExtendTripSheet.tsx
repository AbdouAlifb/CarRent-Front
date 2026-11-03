import { parseISO } from 'date-fns';
import { useState } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, Calendar, SelectField, Sheet, TextAreaField } from '@/design-system';
import { ns, useT } from '@/i18n';
import { toISODate } from '@/lib/clock';
import type { Trip, TripExtension } from '@/services/domain';
import { useRequestExtension } from '@/services/queries';
import { messages } from '../../i18n';
import { extensionTimes, extensionWindow, isInExtensionWindow, NOTE_MAX } from './tripActions';
import styles from './ExtendTripSheet.module.css';

/**
 * «Prolonger» (TR-04): a new return day (local, from the day after the current return up to 30 days),
 * a return time and an optional reason. The server prices the request and the agency confirms it, so
 * no amount is shown before sending; the server's answer (new total) is shown after.
 */
export function ExtendTripSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  const extend = useRequestExtension();
  const range = extensionWindow(trip.end);
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState(() => parseISO(range.min));
  const [time, setTime] = useState(trip.returnTime || '18:00');
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<TripExtension>();

  const submit = () => {
    if (!day) return;
    extend.mutate(
      { id: trip.id, request: { returnDate: day, returnTime: time, reason: reason.trim() || undefined } },
      { onSuccess: setResult },
    );
  };

  if (result) {
    return (
      <Sheet
        open
        onClose={onClose}
        size="sm"
        eyebrow={trip.ref}
        title={t('extend.sent')}
        footer={
          <Button size="sm" onClick={onClose}>
            {tc('close')}
          </Button>
        }
      >
        <div className={styles.body}>
          <div className={styles.dates}>
            <div>
              <span>{t('extend.newReturn')}</span>
              <b>
                {f.dayShort(result.returnDate)} · {result.returnTime}
              </b>
            </div>
            {result.newTotal !== undefined && (
              <div>
                <span>{t('extend.newTotal')}</span>
                <b>{f.money(result.newTotal)}</b>
              </div>
            )}
            {result.difference !== undefined && result.difference > 0 && (
              <div>
                <span>{t('extend.extra')}</span>
                <b>+ {f.money(result.difference)}</b>
              </div>
            )}
          </div>
          <Alert tone="ok">{t('extend.sentText')}</Alert>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      size="md"
      eyebrow={trip.ref}
      title={t('extend.title')}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {tc('cancel')}
          </Button>
          <Button size="sm" loading={extend.isPending} disabled={!day} onClick={submit}>
            {t('extend.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <div className={styles.dates}>
          <div>
            <span>{t('extend.departure')}</span>
            <b>
              {f.dayShort(trip.start)} · {trip.pickupTime}
            </b>
          </div>
          <div>
            <span>{t('extend.currentReturn')}</span>
            <b>
              {f.dayShort(trip.end)} · {trip.returnTime}
            </b>
          </div>
        </div>
        <span className="t-label">{t('extend.newDate')}</span>
        <Calendar
          month={month}
          onMonthChange={setMonth}
          start={day ? parseISO(day) : null}
          onPick={(d) => {
            const iso = toISODate(d);
            if (isInExtensionWindow(iso, trip.end)) setDay(iso);
          }}
          isDisabled={(d) => !isInExtensionWindow(toISODate(d), trip.end)}
          hint={
            day
              ? t('extend.returnOn', { day: f.dayLong(day) })
              : t('extend.window', { from: f.dayShort(range.min), to: f.dayShort(range.max) })
          }
        />
        <SelectField label={t('extend.time')} value={time} onChange={(e) => setTime(e.target.value)}>
          {extensionTimes(trip.returnTime).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label={t('extend.reason')}
          placeholder={t('extend.reasonPlaceholder')}
          rows={2}
          maxLength={NOTE_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value.slice(0, NOTE_MAX))}
        />
        <Alert tone="warn" icon="info">
          {t('extend.note')}
        </Alert>
        {extend.isError && <Alert tone="error">{extend.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
