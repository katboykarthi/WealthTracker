import { useEffect, useRef, useState } from "react";
import { Button } from "./Controls";
import "../motion/motion.css";

const HOLD_DURATION_MS = 1200;

/**
 * Destructive button requiring a 1.2s pointer hold with visual fill progress.
 * Releasing or leaving cancels. Keyboard users press Enter/Space to trigger
 * directly inside the confirmation dialog (never trapped by pointer hold).
 */
export function HoldToDeleteButton({ onConfirm, disabled = false, children = "Hold 1.2s to delete", ...props }) {
  const timerRef = useRef(null);
  const [holding, setHolding] = useState(false);

  function cancel() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  }

  useEffect(() => cancel, []);

  function startHold(event) {
    if (disabled || event.button > 0) return;
    cancel();
    setHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      onConfirm?.();
    }, HOLD_DURATION_MS);
  }

  return (
    <Button
      variant="danger"
      disabled={disabled}
      className="wt-button wt-hold-delete"
      data-holding={holding}
      onPointerDown={startHold}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onClick={event => {
        // Allow keyboard activation (detail === 0) as the accessible fallback inside the confirm dialog.
        if (event.detail === 0 && !disabled) onConfirm?.();
      }}
      {...props}
    >
      <span className="wt-hold-delete-fill" aria-hidden="true" />
      {children}
    </Button>
  );
}
