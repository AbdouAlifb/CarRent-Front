import { useState } from 'react';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, Sheet, Stars, TextAreaField, useToast } from '@/design-system';
import { useT } from '@/i18n';
import type { Trip } from '@/services/domain';
import { useRateTripCriteria } from '@/services/queries';
import { messages } from '../../i18n';
import { average, criteriaFor, NOTE_MAX, presetScores } from './tripActions';
import styles from './RateTripSheet.module.css';

interface RateTripSheetProps {
  trip: Trip;
  /** Stars tapped on the card: every criterion starts there (0 = none). */
  initialStars?: number;
  /** Home prompt: a friendlier eyebrow. */
  eyebrow?: string;
  onClose: () => void;
  /** After the server accepted the rating (average of the criteria). */
  onRated?: (stars: number) => void;
}

/**
 * Rating of a finished trip (API-RAT-4 / API-ACT-14): the five criteria of its kind, each 1–5, and a comment
 * (the server refuses a rating without one).
 */
export function RateTripSheet({ trip, initialStars = 0, eyebrow, onClose, onRated }: RateTripSheetProps) {
  const t = useT(messages);
  const f = useFormat();
  const toast = useToast();
  const rate = useRateTripCriteria();
  const criteria = criteriaFor(trip.kind);
  const [scores, setScores] = useState<Record<string, number>>(() => presetScores(trip.kind, initialStars));
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);

  const missing = criteria.filter((c) => !scores[c.key]).length;
  const commentError = tried && !comment.trim() ? t('rating.commentRequired') : undefined;

  const submit = () => {
    setTried(true);
    if (missing > 0 || !comment.trim()) return;
    rate.mutate(
      { id: trip.id, rating: { scores, comment: comment.trim() } },
      {
        onSuccess: () => {
          toast.show(t('rating.sent'));
          onRated?.(Math.round(average(scores)));
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow={eyebrow ?? trip.ref}
      title={trip.kind === 'vehicle' ? t('rating.vehicle') : t('rating.experience')}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('rating.later')}
          </Button>
          <Button size="sm" loading={rate.isPending} onClick={submit}>
            {t('rating.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.lead}>
          {trip.title}
          {trip.start ? ` · ${f.range(trip.start, trip.end || trip.start)}` : ''}
        </p>
        <ul className={styles.criteria}>
          {criteria.map((c) => (
            <li key={c.key}>
              <span>{t(c.label)}</span>
              <Stars
                label={t(c.label)}
                value={scores[c.key] ?? 0}
                onChange={(n) => setScores((s) => ({ ...s, [c.key]: n }))}
              />
            </li>
          ))}
        </ul>
        {tried && missing > 0 && <p className={styles.error}>{t('rating.missing')}</p>}
        <TextAreaField
          label={t('rating.comment')}
          placeholder={t('rating.commentPlaceholder')}
          rows={3}
          maxLength={NOTE_MAX}
          value={comment}
          error={commentError}
          onChange={(e) => setComment(e.target.value.slice(0, NOTE_MAX))}
        />
        {rate.isError && <Alert tone="error">{rate.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
