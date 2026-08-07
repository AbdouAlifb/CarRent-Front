import React, { useEffect, useRef } from "react";
import type { LeaveStage } from "./useLeaveCheckoutGuard";
import "./leave-checkout-dialog.css";

/**
 * "Are you sure you want to leave without paying?"
 *
 * Two very different messages behind one component, because the client is
 * losing two very different things:
 *  - `form`   — nothing exists yet; they lose what they typed.
 *  - `unpaid` — the reservation EXISTS at `awaiting_payment`. Saying "you will
 *    lose it" would be a lie: it is kept, and they can finish paying later from
 *    « Mes réservations ». Telling them that is the whole point of the dialog —
 *    it turns a dead end into a decision.
 *
 * Staying is the primary action. Leaving stays available and unambiguous — a
 * dialog that makes the exit hard is a dark pattern, not guidance.
 */

export interface LeaveCheckoutDialogProps {
  open: boolean;
  stage: LeaveStage;
  onStay: () => void;
  onLeave: () => void;
  copy: {
    title: string;
    text: string;
    stay: string;
    leave: string;
    /** Only shown for `unpaid` — where their booking goes. */
    hint?: string;
  };
}

const LeaveCheckoutDialog: React.FC<LeaveCheckoutDialogProps> = ({
  open,
  stage,
  onStay,
  onLeave,
  copy,
}) => {
  const stayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;

    // Escape resolves to the SAFE option. A client who panics and hits Escape
    // must not lose their booking to it.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onStay();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    // The checkout can be mid-scroll behind this; lock it like the car sheet does.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    stayRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onStay]);

  if (!open) return null;

  return (
    <div
      className="lcd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lcd-title"
      aria-describedby="lcd-text"
      // Backdrop click is the same as Escape: the safe option.
      onClick={onStay}
    >
      <div className="lcd-card" onClick={(e) => e.stopPropagation()}>
        <div className={`lcd-icon lcd-icon--${stage}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>

        <h2 className="lcd-title" id="lcd-title">
          {copy.title}
        </h2>
        <p className="lcd-text" id="lcd-text">
          {copy.text}
        </p>

        {copy.hint && (
          <p className="lcd-hint">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{copy.hint}</span>
          </p>
        )}

        <div className="lcd-actions">
          <button ref={stayRef} type="button" className="lcd-btn lcd-btn--stay" onClick={onStay}>
            {copy.stay}
          </button>
          <button type="button" className="lcd-btn lcd-btn--leave" onClick={onLeave}>
            {copy.leave}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LeaveCheckoutDialog;
