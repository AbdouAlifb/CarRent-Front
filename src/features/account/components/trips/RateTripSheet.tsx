import { useState } from 'react';
import { Alert, Button, Sheet, Stars, TextAreaField, useToast } from '@/design-system';
import { formatRange } from '@/lib/format';
import type { Trip } from '@/services/domain';
import { useRateTripCriteria } from '@/services/queries';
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
  const toast = useToast();
  const rate = useRateTripCriteria();
  const criteria = criteriaFor(trip.kind);
  const [scores, setScores] = useState<Record<string, number>>(() => presetScores(trip.kind, initialStars));
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);

  const missing = criteria.filter((c) => !scores[c.key]).length;
  const commentError = tried && !comment.trim() ? 'Ajoutez un commentaire à votre avis.' : undefined;

  const submit = () => {
    setTried(true);
    if (missing > 0 || !comment.trim()) return;
    rate.mutate(
      { id: trip.id, rating: { scores, comment: comment.trim() } },
      {
        onSuccess: () => {
          toast.show('Merci pour votre avis !');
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
      title={trip.kind === 'vehicle' ? 'Comment s’est passée votre location ?' : 'Comment s’est passée votre expérience ?'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Plus tard
          </Button>
          <Button size="sm" loading={rate.isPending} onClick={submit}>
            Envoyer mon avis
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.lead}>
          {trip.title}
          {trip.start ? ` · ${formatRange(trip.start, trip.end || trip.start)}` : ''}
        </p>
        <ul className={styles.criteria}>
          {criteria.map((c) => (
            <li key={c.key}>
              <span>{c.label}</span>
              <Stars
                label={c.label}
                value={scores[c.key] ?? 0}
                onChange={(n) => setScores((s) => ({ ...s, [c.key]: n }))}
              />
            </li>
          ))}
        </ul>
        {tried && missing > 0 && <p className={styles.error}>Notez chaque critère de 1 à 5 étoiles.</p>}
        <TextAreaField
          label="Votre commentaire *"
          placeholder="Partagez votre expérience…"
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
