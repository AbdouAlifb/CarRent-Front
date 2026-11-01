import { parseISO } from 'date-fns';
import { useState } from 'react';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, Calendar, SelectField, Sheet, TextAreaField } from '@/design-system';
import { toISODate } from '@/lib/clock';
import { formatDayLong, formatDayShort } from '@/lib/format';
import type { Trip, TripExtension } from '@/services/domain';
import { useRequestExtension } from '@/services/queries';
import { extensionTimes, extensionWindow, isInExtensionWindow, NOTE_MAX } from './tripActions';
import styles from './ExtendTripSheet.module.css';

/**
 * «Prolonger» (TR-04): a new return day (local, from the day after the current return up to 30 days),
 * a return time and an optional reason. The server prices the request and the agency confirms it, so
 * no amount is shown before sending; the server's answer (new total) is shown after.
 */
export function ExtendTripSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const money = useMoney();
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
        title="Demande de prolongation envoyée"
        footer={
          <Button size="sm" onClick={onClose}>
            Fermer
          </Button>
        }
      >
        <div className={styles.body}>
          <div className={styles.dates}>
            <div>
              <span>Nouveau retour</span>
              <b>
                {formatDayShort(result.returnDate)} · {result.returnTime}
              </b>
            </div>
            {result.newTotal !== undefined && (
              <div>
                <span>Nouveau total</span>
                <b>{money(result.newTotal)}</b>
              </div>
            )}
            {result.difference !== undefined && result.difference > 0 && (
              <div>
                <span>Supplément</span>
                <b>+ {money(result.difference)}</b>
              </div>
            )}
          </div>
          <Alert tone="ok">
            Votre demande est transmise à l’agence. Vous êtes prévenu par e-mail dès qu’elle l’accepte ou la refuse.
          </Alert>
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
      title="Prolonger la location"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button size="sm" loading={extend.isPending} disabled={!day} onClick={submit}>
            Envoyer la demande
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <div className={styles.dates}>
          <div>
            <span>Départ</span>
            <b>
              {formatDayShort(trip.start)} · {trip.pickupTime}
            </b>
          </div>
          <div>
            <span>Retour actuel</span>
            <b>
              {formatDayShort(trip.end)} · {trip.returnTime}
            </b>
          </div>
        </div>
        <span className="t-label">Nouvelle date de retour</span>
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
              ? `Retour le ${formatDayLong(day)}`
              : `Du ${formatDayShort(range.min)} au ${formatDayShort(range.max)} (30 jours au plus)`
          }
        />
        <SelectField label="Heure de retour" value={time} onChange={(e) => setTime(e.target.value)}>
          {extensionTimes(trip.returnTime).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label="Raison (facultatif)"
          placeholder="Pourquoi souhaitez-vous prolonger votre location ?"
          rows={2}
          maxLength={NOTE_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value.slice(0, NOTE_MAX))}
        />
        <Alert tone="warn" icon="info">
          La demande est envoyée à l’agence, une seule fois par réservation. Le prix est calculé par Cardnd et la
          prolongation confirmée par l’agence.
        </Alert>
        {extend.isError && <Alert tone="error">{extend.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
