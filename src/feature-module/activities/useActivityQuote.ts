/**
 * useActivityQuote — the checkout's live price, asked of the server (B12.4).
 *
 * Debounced because the selection changes on every click of the participant stepper; a
 * quote is cheap and writes nothing, but one round trip per keystroke is still rude.
 * The previous quote is kept visible while a new one is in flight so the total never
 * blinks to zero mid-edit — `loading` is what the UI disables the pay button with.
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityQuote, QuoteSelection, fetchActivityQuote } from './activityQuote';

export interface QuoteState {
  quote: ActivityQuote | null;
  loading: boolean;
  /** The server's French explanation when this selection cannot be priced. */
  error: string | null;
}

export function useActivityQuote(
  activityId: string | undefined,
  selection: QuoteSelection,
  enabled = true
): QuoteState {
  const [state, setState] = useState<QuoteState>({ quote: null, loading: false, error: null });
  // Only the LAST request may write state: a slow early quote must never overwrite a
  // fresh one and show a price for a selection the client has already changed.
  const requestRef = useRef(0);

  const key = JSON.stringify([
    selection.optionId, selection.slotId, selection.date, selection.startTime, selection.participants,
    selection.children, selection.infants, selection.eligibilityGrantId, selection.selectedAddonNames, selection.pickup,
  ]);

  useEffect(() => {
    const ticket = ++requestRef.current;
    if (!activityId || !enabled || !selection.participants || selection.participants < 1) {
      setState({ quote: null, loading: false, error: null });
      return;
    }
    setState(prev => ({ ...prev, loading: true, error: null }));

    const timer = setTimeout(() => {
      fetchActivityQuote(activityId, selection)
        .then(quote => {
          if (ticket !== requestRef.current) return;
          setState({ quote, loading: false, error: null });
        })
        .catch(err => {
          if (ticket !== requestRef.current) return;
          setState({ quote: null, loading: false, error: err.message });
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [activityId, enabled, key]); // eslint-disable-line

  return state;
}
