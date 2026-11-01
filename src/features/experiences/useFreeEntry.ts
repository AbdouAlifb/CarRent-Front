/*
 * Free-entry request of the checkout (legacy `ActivityEligibilityRequest`, AC-04, LOGIC §3.2), with the same
 * storage key (L10) so a request made on the old site, or before a reload, is found again.
 *
 *   key K = [activityId, optionId, true, date, {adults, children, infants}]
 *   requested = enabled && (wanted || remembered(K))        — `wanted` carries over when K changes
 *   remembered + signed in → GET the request (a failure forgets it)
 *   grant = approved && not used → the quote and the booking carry it; requested without a grant → payment blocked
 *   rejected | used → «Nouvelle demande» forgets it; unticking forgets it
 */
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { readRaw, removeRaw, writeRaw } from '@/services/storage';
import type { EligibilityRequest, ExperiencePack, ExperienceSelection } from '@/services/domain';
import { useEligibilityRequest, useRequestEligibility } from '@/services/queries';
import { eligibilityStorageKey } from './selection';

export interface FreeEntry {
  /** The option offers a free-entry request. */
  enabled: boolean;
  /** The box is ticked (or a request is remembered for this exact selection). */
  requested: boolean;
  request: EligibilityRequest | null;
  /** Approved and unused: the quote and the booking carry it. */
  grantId: string | null;
  /** Payment must wait (AC-04): requested without a grant for this selection. */
  blocked: boolean;
  loading: boolean;
  error: string | null;
  setWanted: (on: boolean) => void;
  send: (free: { adults: number; children: number; infants: number }, proof: string) => void;
  sending: boolean;
  refresh: () => void;
  /** Rejected or already used: forget it and ask again. */
  restart: () => void;
}

export const freeEntryState = (
  enabled: boolean,
  wanted: boolean,
  remembered: string | null,
  request: EligibilityRequest | null | undefined,
) => {
  const requested = enabled && (wanted || !!remembered);
  const grantId =
    requested && request && remembered === request.id && request.status === 'approved' && !request.used
      ? request.id
      : null;
  return { requested, grantId, blocked: requested && !grantId };
};

export function useFreeEntry(
  sel: ExperienceSelection | null,
  pack: ExperiencePack | undefined,
  signedIn: boolean,
): FreeEntry {
  const enabled = !!pack?.eligibility && !!sel;
  const key =
    sel && enabled
      ? eligibilityStorageKey({
          experienceId: sel.experienceId,
          packId: sel.packId,
          date: sel.date,
          adults: sel.adults,
          children: sel.children,
          infants: sel.infants ?? 0,
        })
      : null;
  const [wanted, setWantedState] = useState(false);
  // Storage is read again after each write (`version`).
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` re-reads the key after a write
  const requestId = useMemo(() => (key ? readRaw(key) : null), [key, version]);

  const query = useEligibilityRequest(requestId, signedIn && enabled);
  const create = useRequestEligibility();
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  });

  // A remembered request the server no longer gives back (deleted, another account) is forgotten.
  const failed = query.isError && !!requestId;
  useEffect(() => {
    if (failed && key) {
      removeRaw(key);
      bump();
    }
  }, [failed, key]);

  const request = requestId && query.data?.id === requestId ? query.data : null;
  const state = freeEntryState(enabled, wanted, requestId, request);

  return {
    enabled,
    ...state,
    request,
    loading: query.isFetching,
    error: create.error?.message ?? null,
    setWanted: (on) => {
      setWantedState(on);
      if (!on && key) {
        removeRaw(key);
        bump();
      }
    },
    send: (free, proof) => {
      if (!sel || !key) return;
      const sentFor = key;
      create.mutate(
        {
          experienceId: sel.experienceId,
          packId: sel.packId,
          date: sel.date,
          participants: { adults: sel.adults, children: sel.children, infants: sel.infants ?? 0 },
          free,
          proof,
        },
        {
          onSuccess: (r) => {
            // Kept only for the selection it was made for (the client may have changed it meanwhile).
            if (keyRef.current === sentFor) {
              writeRaw(sentFor, r.id);
              bump();
            }
          },
        },
      );
    },
    sending: create.isPending,
    refresh: () => void query.refetch(),
    restart: () => {
      if (key) removeRaw(key);
      create.reset();
      bump();
    },
  };
}
