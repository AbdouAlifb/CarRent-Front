import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import { readRawSession, writeRawSession } from '@/services/storage';
import { useSession, useTripToRate } from '@/services/queries';
import { messages } from '../../i18n';
import { RateTripSheet } from './RateTripSheet';

/** Delay before the check, as on the old home page (useCompletedReservationCheck). */
const DELAY_MS = 2000;
/** Legacy session key (S3): one prompt per tab per client. */
const ratingPromptKey = (clientId: string) => `rating_modal_shown_${clientId}`;

/**
 * Home rating prompt (API-STA-5 → API-RAT-7): 2 s after the home page opens, a signed-in client whose first
 * completed rental is not rated yet is asked to rate it, once per tab (`rating_modal_shown_<clientId>`).
 */
export function RatingPrompt() {
  const t = useT(messages);
  const { data: user } = useSession();
  const [armed, setArmed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const already = !!user && readRawSession(ratingPromptKey(user.id)) !== null;

  useEffect(() => {
    if (!user || already) return;
    const t = setTimeout(() => setArmed(true), DELAY_MS);
    return () => clearTimeout(t);
  }, [user, already]);

  const toRate = useTripToRate(armed && !!user && !already);
  const trip = toRate.data;

  // The flag is written when the prompt is shown (legacy), so a reload in the same tab does not ask again.
  useEffect(() => {
    if (trip && user && !already) writeRawSession(ratingPromptKey(user.id), 'true');
  }, [trip, user, already]);

  if (!trip || dismissed || !user) return null;
  return <RateTripSheet trip={trip} eyebrow={t('rating.lastRental')} onClose={() => setDismissed(true)} />;
}
