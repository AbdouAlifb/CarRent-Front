import clsx from 'clsx';
import { useId, useState } from 'react';
import { formatCharge } from '@/components/payment/charge';
import { Alert, Button, Chip, ChipGroup, SelectField, Sheet, Skeleton, TextAreaField } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { CancelAlertAnswers, CancelOutcome, CancelReason, Trip } from '@/services/domain';
import { useCancelPreview, useCancelTripRequest } from '@/services/queries';
import {
  ALERT_QUESTIONS,
  CANCEL_REASONS,
  cancelAlertLevel,
  cancelStep,
  EMPTY_ANSWERS,
  hoursUntilPickup,
  NOTE_MAX,
  outcomeText,
  previewText,
} from './tripActions';
import styles from './CancelTripSheet.module.css';

interface CancelTripSheetProps {
  trip: Trip;
  onClose: () => void;
}

/**
 * Cancel a booking (TR-03). Vehicles: the refund comes from the server preview (`cancel-preview`), the client
 * picks one of the five reasons, may add a note (≤ 500), answers three questions within 48 h of the pickup,
 * then sees what happened to the money. Experiences: the booking's cancellation terms, then the outcome.
 */
export function CancelTripSheet({ trip, onClose }: CancelTripSheetProps) {
  const cancel = useCancelTripRequest();
  const [outcome, setOutcome] = useState<CancelOutcome>();
  const vehicle = trip.kind === 'vehicle';
  const preview = useCancelPreview(trip.id, vehicle);
  const money = (amount: number, currency: string) => formatCharge(amount, currency);
  const formId = useId();

  const [reason, setReason] = useState<CancelReason | ''>('');
  const [note, setNote] = useState('');
  const [answers, setAnswers] = useState<CancelAlertAnswers>(EMPTY_ANSWERS);
  const [now] = useState(() => new Date());
  const level = cancelAlertLevel(hoursUntilPickup(trip, now));

  const step = vehicle
    ? cancelStep({
        previewPending: preview.isPending,
        previewError: preview.isError,
        preview: preview.data,
        outcome,
      })
    : outcome
      ? 'outcome'
      : 'form';

  const submit = () => {
    if (vehicle && !reason) return;
    cancel.mutate(
      {
        id: trip.id,
        request: {
          reason: reason || 'other',
          note: note.trim() || undefined,
          alertAnswers: vehicle && level ? answers : undefined,
        },
      },
      { onSuccess: setOutcome },
    );
  };

  const summary = (
    <p className={styles.lead}>
      {trip.title} · {formatDayShort(trip.start)}
      {trip.pickupTime ? ` · ${trip.pickupTime}` : ''}
      {vehicle ? ` → ${formatDayShort(trip.end)} · ${trip.returnTime}` : ''}
    </p>
  );

  if (step === 'outcome' && outcome) {
    return (
      <Sheet
        open
        onClose={onClose}
        size="sm"
        eyebrow={trip.ref}
        title="Réservation annulée"
        footer={
          <Button size="sm" onClick={onClose}>
            Fermer
          </Button>
        }
      >
        <div className={styles.body} role="status">
          {summary}
          <Alert tone="ok">{outcomeText(outcome, money)}</Alert>
        </div>
      </Sheet>
    );
  }

  const canSubmit = vehicle ? step === 'form' && !!reason : true;

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow={trip.ref}
      title="Annuler cette réservation ?"
      footer={
        step === 'blocked' ? (
          <Button size="sm" onClick={onClose}>
            Fermer
          </Button>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Garder ma réservation
            </Button>
            <Button size="sm" loading={cancel.isPending} disabled={!canSubmit} onClick={submit}>
              Confirmer l’annulation
            </Button>
          </>
        )
      }
    >
      <div className={styles.body}>
        {summary}

        {vehicle ? (
          <>
            <span className="t-label">Remboursement</span>
            {step === 'loading' ? (
              <Skeleton height={64} radius={18} />
            ) : step === 'previewError' ? (
              <Alert tone="warn">
                Le montant remboursé n’a pas pu être calculé.{' '}
                <button type="button" className={styles.link} onClick={() => void preview.refetch()}>
                  Réessayer
                </button>
              </Alert>
            ) : step === 'blocked' ? (
              <Alert tone="warn">
                {preview.data?.blocked === 'start_date_reached'
                  ? 'La date de début est atteinte : contactez l’assistance pour annuler cette réservation.'
                  : 'Cette réservation ne peut plus être annulée.'}
              </Alert>
            ) : (
              preview.data && (
                <div className={styles.refund}>
                  {preview.data.refundAmount > 0 && !preview.data.released && (
                    <b className={styles.amount}>{money(preview.data.refundAmount, preview.data.currency)}</b>
                  )}
                  <p>{previewText(preview.data, money)}</p>
                </div>
              )
            )}

            {step === 'form' && (
              <form
                id={formId}
                className={styles.form}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <SelectField
                  label="Raison de l’annulation *"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as CancelReason | '')}
                  required
                >
                  <option value="">Sélectionnez une raison</option>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </SelectField>
                <TextAreaField
                  label="Détails (facultatif)"
                  placeholder="Partagez plus de détails si vous le souhaitez…"
                  maxLength={NOTE_MAX}
                  rows={3}
                  value={note}
                  hint={`${note.length}/${NOTE_MAX}`}
                  onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
                />
                {level && (
                  <AlertQuestions
                    level={level}
                    answers={answers}
                    onChange={(patch) => setAnswers((a) => ({ ...a, ...patch }))}
                  />
                )}
              </form>
            )}
          </>
        ) : (
          <>
            <span className="t-label">Conditions d’annulation</span>
            <div className={styles.refund}>
              <p>{trip.cancellationText ?? 'Le remboursement suit les conditions d’annulation du prestataire.'}</p>
              {trip.status === 'pending' && (
                <p className="t-small t-muted">
                  Tant que le prestataire n’a pas confirmé, l’autorisation sur votre carte est simplement annulée.
                </p>
              )}
            </div>
          </>
        )}
        {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      </div>
    </Sheet>
  );
}

function AlertQuestions({
  level,
  answers,
  onChange,
}: {
  level: 'critical' | 'warning';
  answers: CancelAlertAnswers;
  onChange: (patch: Partial<CancelAlertAnswers>) => void;
}) {
  return (
    <fieldset className={clsx(styles.alert, level === 'critical' && styles.critical)}>
      <legend className={styles.alertTitle}>
        {level === 'critical'
          ? 'Attention : votre prise en charge est dans moins de 24 h'
          : 'Votre prise en charge est dans moins de 48 h'}
      </legend>
      {ALERT_QUESTIONS.map((q) => {
        const value = answers[q.key];
        return (
          <div key={q.key} className={styles.question}>
            <p id={`q-${q.key}`}>{q.text}</p>
            <ChipGroup role="group" aria-labelledby={`q-${q.key}`}>
              <Chip selected={value === true} onClick={() => onChange({ [q.key]: true })}>
                Oui
              </Chip>
              <Chip selected={value === false} onClick={() => onChange({ [q.key]: false })}>
                Non
              </Chip>
            </ChipGroup>
            {value !== null && (
              <TextAreaField
                label="Précisez (facultatif)"
                rows={2}
                maxLength={NOTE_MAX}
                value={answers[q.noteKey]}
                onChange={(e) => onChange({ [q.noteKey]: e.target.value.slice(0, NOTE_MAX) })}
              />
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
