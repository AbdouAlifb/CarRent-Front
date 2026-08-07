import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Guarding the checkout exit.
 *
 * Three ways out of this page, and the browser gives us different powers over
 * each — this hook owns the two we can act on and is honest about the third:
 *
 *  - **Stripe popup dismissed** — fully ours. This is the sharpest moment: the
 *    reservation already EXISTS at `awaiting_payment`, so "quit" here means
 *    walking away from a booking that is one card form from being real.
 *  - **Browser Back** — ours, via a history sentinel (below).
 *  - **Tab close / reload** — `beforeunload` only. Every browser has ignored
 *    custom text since ~2016 and shows its own generic wording; it cannot be
 *    designed. We arm it anyway, because a plain "Leave site?" still beats
 *    losing the booking silently.
 *
 * `useBlocker` is deliberately not used: it needs a data router, and this app
 * mounts a plain `<BrowserRouter>` (`src/index.tsx`).
 */

export type LeaveStage = "none" | "form" | "unpaid";

/** What the client stands to lose right now. `none` = don't get in their way. */
export function leaveGuardStage(input: {
  hasUnpaidReservation: boolean;
  isFormTouched: boolean;
  isPaid: boolean;
}): LeaveStage {
  // Paid means done — the success navigation must never be interrupted.
  if (input.isPaid) return "none";
  // An unpaid reservation outranks a dirty form: there is a real row on the
  // server, and a different thing to tell them about it.
  if (input.hasUnpaidReservation) return "unpaid";
  if (input.isFormTouched) return "form";
  return "none";
}

/** Which exit the client is attempting. `paymentModal` never leaves the page. */
export type LeaveIntent = "back" | "paymentModal";

export function useLeaveCheckoutGuard(stage: LeaveStage) {
  const [pending, setPending] = useState<LeaveIntent | null>(null);
  const armed = stage !== "none";
  // Set just before we hand control back to the browser, so our own popstate
  // handler doesn't re-open the dialog on the navigation we just allowed.
  const leavingRef = useRef(false);

  // Mirrors `pending` so stay/leave can read it synchronously — a functional
  // setState updater does NOT run inline under React 18 batching, so reading
  // the intent that way would hand back `undefined`.
  const pendingRef = useRef<LeaveIntent | null>(null);
  const setIntent = useCallback((next: LeaveIntent | null) => {
    pendingRef.current = next;
    setPending(next);
  }, []);

  // ── Tab close / reload ────────────────────────────────────────────────────
  useEffect(() => {
    if (!armed) return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Chrome still requires returnValue to be set for the prompt to show.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [armed]);

  // ── Browser Back ──────────────────────────────────────────────────────────
  // One sentinel entry is pushed while armed. Back consumes it and fires
  // popstate with the client still on this page, which is our cue to ask.
  // Staying re-pushes the sentinel; leaving lets the next Back through. The
  // stack therefore grows by at most one entry, never once per press.
  useEffect(() => {
    if (!armed) return undefined;
    window.history.pushState(null, "", window.location.href);
    const onPop = () => {
      if (leavingRef.current) return;
      pendingRef.current = "back";
      setPending("back");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [armed]);

  /** Client chose to stay: re-arm the sentinel Back just consumed. */
  const stay = useCallback(() => {
    if (pendingRef.current === "back") {
      window.history.pushState(null, "", window.location.href);
    }
    setIntent(null);
  }, [setIntent]);

  /** Client chose to leave. Returns the intent so the caller can act on it. */
  const leave = useCallback((): LeaveIntent | null => {
    const intent = pendingRef.current;
    setIntent(null);
    if (intent === "back") {
      leavingRef.current = true;
      window.history.back();
    }
    return intent;
  }, [setIntent]);

  /**
   * Ask before an exit we control. Returns true when there is nothing to guard,
   * so the caller can just proceed.
   */
  const requestLeave = useCallback(
    (intent: LeaveIntent): boolean => {
      if (!armed) return true;
      setIntent(intent);
      return false;
    },
    [armed, setIntent]
  );

  return { pending, stay, leave, requestLeave, armed };
}
