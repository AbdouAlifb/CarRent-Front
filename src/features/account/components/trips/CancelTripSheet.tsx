import clsx from 'clsx';
import { useId, useState } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, Chip, ChipGroup, SelectField, Sheet, Skeleton, TextAreaField } from '@/design-system';
import { ns, useT } from '@/i18n';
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
import { messages } from '../../i18n';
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
  const t = useT(messages);
  const tc = useT(ns.common);
  const tl = useT(ns.labels);
  const f = useFormat();
  const cancel = useCancelTripRequest();
  const [outcome, setOutcome] = useState<CancelOutcome>();
  const vehicle = trip.kind === 'vehicle';
  const preview = useCancelPreview(trip.id, vehicle);
  const money = f.charge;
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
      {trip.title} · {f.dayShort(trip.start)}
      {trip.pickupTime ? ` · ${trip.pickupTime}` : ''}
      {vehicle ? ` → ${f.dayShort(trip.end)} · ${trip.returnTime}` : ''}
    </p>
  );

  if (step === 'outcome' && outcome) {
    return (
      <Sheet
        open
        onClose={onClose}
        size="sm"
        eyebrow={trip.ref}
        title={t('cancel.done')}
        footer={
          <Button size="sm" onClick={onClose}>
            {tc('close')}
          </Button>
        }
      >
        <div className={styles.body} role="status">
          {summary}
          <Alert tone="ok">{outcomeText(outcome, money, t)}</Alert>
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
      title={t('cancel.title')}
      footer={
        step === 'blocked' ? (
          <Button size="sm" onClick={onClose}>
            {tc('close')}
          </Button>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('cancel.keep')}
            </Button>
            <Button size="sm" loading={cancel.isPending} disabled={!canSubmit} onClick={submit}>
              {t('cancel.confirm')}
            </Button>
          </>
        )
      }
    >
      <div className={styles.body}>
        {summary}

        {vehicle ? (
          <>
            <span className="t-label">{t('cancel.refund')}</span>
            {step === 'loading' ? (
              <Skeleton height={64} radius={18} />
            ) : step === 'previewError' ? (
              <Alert tone="warn">
                {t('cancel.previewError')}{' '}
                <button type="button" className={styles.link} onClick={() => void preview.refetch()}>
                  {tc('retry')}
                </button>
              </Alert>
            ) : step === 'blocked' ? (
              <Alert tone="warn">
                {preview.data?.blocked === 'start_date_reached'
                  ? t('cancel.blocked.started')
                  : t('cancel.blocked.other')}
              </Alert>
            ) : (
              preview.data && (
                <div className={styles.refund}>
                  {preview.data.refundAmount > 0 && !preview.data.released && (
                    <b className={styles.amount}>{money(preview.data.refundAmount, preview.data.currency)}</b>
                  )}
                  <p>{previewText(preview.data, money, t)}</p>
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
                  label={t('cancel.reason')}
                  value={reason}
                  onChange={(e) => setReason(e.target.value as CancelReason | '')}
                  required
                >
                  <option value="">{t('cancel.reason.placeholder')}</option>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {t(r.label)}
                    </option>
                  ))}
                </SelectField>
                <TextAreaField
                  label={t('cancel.details')}
                  placeholder={t('cancel.detailsPlaceholder')}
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
            <span className="t-label">{t('cancel.terms')}</span>
            <div className={styles.refund}>
              <p>{trip.cancellationText ?? tl('refundTerms.provider')}</p>
              {trip.status === 'pending' && <p className="t-small t-muted">{t('cancel.pendingNote')}</p>}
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
  const t = useT(messages);
  return (
    <fieldset className={clsx(styles.alert, level === 'critical' && styles.critical)}>
      <legend className={styles.alertTitle}>
        {level === 'critical' ? t('cancel.alert.critical') : t('cancel.alert.warning')}
      </legend>
      {ALERT_QUESTIONS.map((q) => {
        const value = answers[q.key];
        return (
          <div key={q.key} className={styles.question}>
            <p id={`q-${q.key}`}>{t(q.text)}</p>
            <ChipGroup role="group" aria-labelledby={`q-${q.key}`}>
              <Chip selected={value === true} onClick={() => onChange({ [q.key]: true })}>
                {t('cancel.yes')}
              </Chip>
              <Chip selected={value === false} onClick={() => onChange({ [q.key]: false })}>
                {t('cancel.no')}
              </Chip>
            </ChipGroup>
            {value !== null && (
              <TextAreaField
                label={t('cancel.specify')}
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
