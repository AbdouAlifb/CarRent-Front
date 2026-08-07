import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { leaveGuardStage, useLeaveCheckoutGuard, LeaveStage } from "../useLeaveCheckoutGuard";
import LeaveCheckoutDialog from "../LeaveCheckoutDialog";
import fr from "../../../translations/fr.json";
import en from "../../../translations/en.json";

describe("leaveGuardStage", () => {
  it("stays out of the way when there is nothing to lose", () => {
    expect(leaveGuardStage({ hasUnpaidReservation: false, isFormTouched: false, isPaid: false })).toBe("none");
  });

  it("guards a dirty form before any reservation exists", () => {
    expect(leaveGuardStage({ hasUnpaidReservation: false, isFormTouched: true, isPaid: false })).toBe("form");
  });

  it("an unpaid reservation outranks a dirty form — different thing to say", () => {
    expect(leaveGuardStage({ hasUnpaidReservation: true, isFormTouched: true, isPaid: false })).toBe("unpaid");
  });

  it("NEVER guards once paid — the success navigation must not be interrupted", () => {
    expect(leaveGuardStage({ hasUnpaidReservation: true, isFormTouched: true, isPaid: true })).toBe("none");
  });
});

/** Minimal host so the hook can be driven like the checkout drives it. */
const Harness: React.FC<{ stage: LeaveStage; onLeaveIntent?: (i: string | null) => void }> = ({
  stage,
  onLeaveIntent,
}) => {
  const guard = useLeaveCheckoutGuard(stage);
  return (
    <div>
      <span data-testid="pending">{guard.pending ?? "null"}</span>
      <button onClick={() => guard.requestLeave("paymentModal")}>close-popup</button>
      {/* leave() must be called unconditionally: `onLeaveIntent?.(guard.leave())`
          short-circuits and never evaluates the argument when the callback is
          undefined, which silently skips the thing under test. */}
      <button
        onClick={() => {
          const intent = guard.leave();
          onLeaveIntent?.(intent);
        }}
      >
        do-leave
      </button>
      <button onClick={guard.stay}>do-stay</button>
    </div>
  );
};

describe("useLeaveCheckoutGuard", () => {
  let pushSpy: jest.SpyInstance;
  let backSpy: jest.SpyInstance;

  beforeEach(() => {
    pushSpy = jest.spyOn(window.history, "pushState");
    backSpy = jest.spyOn(window.history, "back").mockImplementation(() => {});
  });
  afterEach(() => {
    pushSpy.mockRestore();
    backSpy.mockRestore();
  });

  it("does not arm anything when there is nothing to guard", () => {
    render(<Harness stage="none" />);
    // No sentinel pushed…
    expect(pushSpy).not.toHaveBeenCalled();
    // …and closing the popup is allowed straight through.
    fireEvent.click(screen.getByText("close-popup"));
    expect(screen.getByTestId("pending")).toHaveTextContent("null");
  });

  it("intercepts the popup dismissal when a reservation is unpaid", () => {
    render(<Harness stage="unpaid" />);
    fireEvent.click(screen.getByText("close-popup"));
    expect(screen.getByTestId("pending")).toHaveTextContent("paymentModal");
  });

  it("asks on browser Back instead of leaving", () => {
    render(<Harness stage="unpaid" />);
    // A sentinel entry is pushed while armed…
    expect(pushSpy).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("pending")).toHaveTextContent("back");
    // …and we have NOT navigated away.
    expect(backSpy).not.toHaveBeenCalled();
  });

  it("re-arms the sentinel when the client stays, so a second Back still asks", () => {
    render(<Harness stage="unpaid" />);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    fireEvent.click(screen.getByText("do-stay"));

    expect(screen.getByTestId("pending")).toHaveTextContent("null");
    expect(pushSpy).toHaveBeenCalledTimes(2); // initial + re-armed

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("pending")).toHaveTextContent("back");
  });

  it("actually navigates back when the client confirms leaving", () => {
    const seen: (string | null)[] = [];
    render(<Harness stage="unpaid" onLeaveIntent={(i) => seen.push(i)} />);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    fireEvent.click(screen.getByText("do-leave"));

    expect(seen).toEqual(["back"]);
    expect(backSpy).toHaveBeenCalledTimes(1);
  });

  it("reports the paymentModal intent so the caller closes only the popup", () => {
    const seen: (string | null)[] = [];
    render(<Harness stage="unpaid" onLeaveIntent={(i) => seen.push(i)} />);
    fireEvent.click(screen.getByText("close-popup"));
    fireEvent.click(screen.getByText("do-leave"));

    expect(seen).toEqual(["paymentModal"]);
    // Dismissing the popup must never navigate the client off the checkout.
    expect(backSpy).not.toHaveBeenCalled();
  });

  it("does not re-prompt on the popstate caused by its own leave", () => {
    render(<Harness stage="unpaid" />);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    fireEvent.click(screen.getByText("do-leave"));

    // The real browser fires popstate as it goes back; that must be ignored.
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("pending")).toHaveTextContent("null");
  });

  it("registers and removes the tab-close guard with the stage", () => {
    const addSpy = jest.spyOn(window, "addEventListener");
    const removeSpy = jest.spyOn(window, "removeEventListener");

    const { unmount } = render(<Harness stage="form" />);
    expect(addSpy).toHaveBeenCalledWith("beforeunload", expect.any(Function));

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("beforeunload", expect.any(Function));

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});

describe("LeaveCheckoutDialog", () => {
  const copy = fr.bookingDetails.leaveGuard.unpaid;

  const renderDialog = (over: Partial<React.ComponentProps<typeof LeaveCheckoutDialog>> = {}) => {
    const onStay = jest.fn();
    const onLeave = jest.fn();
    render(
      <LeaveCheckoutDialog open stage="unpaid" copy={copy} onStay={onStay} onLeave={onLeave} {...over} />
    );
    return { onStay, onLeave };
  };

  it("renders nothing when closed", () => {
    render(<LeaveCheckoutDialog open={false} stage="unpaid" copy={copy} onStay={jest.fn()} onLeave={jest.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the message and both choices", () => {
    renderDialog();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(copy.title)).toBeInTheDocument();
    expect(screen.getByText(copy.stay)).toBeInTheDocument();
    expect(screen.getByText(copy.leave)).toBeInTheDocument();
  });

  it("tells the client their booking is kept — the reassuring half", () => {
    renderDialog();
    expect(screen.getByText(copy.hint)).toBeInTheDocument();
  });

  it("Escape resolves to STAYING, never to losing the booking", () => {
    const { onStay, onLeave } = renderDialog();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onStay).toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("a backdrop click is the safe option too", () => {
    const { onStay, onLeave } = renderDialog();
    fireEvent.click(screen.getByRole("dialog"));
    expect(onStay).toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("leaving stays reachable — this guides, it does not trap", () => {
    const { onLeave } = renderDialog();
    fireEvent.click(screen.getByText(copy.leave));
    expect(onLeave).toHaveBeenCalled();
  });

  it("restores body scroll when it closes", () => {
    const { unmount } = render(
      <LeaveCheckoutDialog open stage="unpaid" copy={copy} onStay={jest.fn()} onLeave={jest.fn()} />
    );
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

describe("translation coverage", () => {
  it.each([
    ["fr", fr],
    ["en", en],
  ])("%s carries every leaveGuard string both stages read", (_name, bundle: any) => {
    const guard = bundle.bookingDetails.leaveGuard;
    ["title", "text", "stay", "leave"].forEach((key) => {
      expect(typeof guard.form[key]).toBe("string");
      expect(guard.form[key].length).toBeGreaterThan(0);
      expect(typeof guard.unpaid[key]).toBe("string");
      expect(guard.unpaid[key].length).toBeGreaterThan(0);
    });
    // The hint is unpaid-only and is the reassurance, so it must exist there.
    expect(typeof guard.unpaid.hint).toBe("string");
    expect(guard.unpaid.hint.length).toBeGreaterThan(0);
  });
});
