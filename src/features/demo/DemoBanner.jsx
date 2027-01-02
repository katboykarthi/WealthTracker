import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import Icon from "../../design-system/Icon";
import "./demo.css";

export function DemoResetModal({ open, busy, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <Modal
      title="Reset demo data?"
      contentLabel="Confirm demo data reset"
      onDismiss={busy ? undefined : onCancel}
      actions={(
        <>
          <Button variant="text" disabled={busy} onClick={onCancel}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={onConfirm}>
            {busy ? "Resetting…" : "Reset demo data"}
          </Button>
        </>
      )}
    >
      <p>
        All changes you made in Demo Mode (assets, accounts, transactions, goals, budgets, and snapshots)
        will be permanently replaced with the original sample portfolio.
      </p>
    </Modal>
  );
}

export function DemoBanner({
  storageWarning = "",
  otherTabChanged = false,
  onResetDemo,
  onExitDemo,
  onReloadDemo,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirmReset() {
    if (busy || !onResetDemo) return;
    setBusy(true);
    try {
      await onResetDemo();
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <aside className="wt-demo-banner" role="region" aria-label="Demo mode notice">
        <div className="wt-demo-banner-copy">
          <span className="wt-demo-banner-badge">
            <Icon name="visibility" size={14} />
            Demo mode
          </span>
          <span>Sample data saved only in this browser. Do not enter personal statements.</span>
        </div>
        <div className="wt-demo-banner-actions">
          {otherTabChanged && onReloadDemo && (
            <Button variant="text" onClick={onReloadDemo}>Reload changes</Button>
          )}
          {onResetDemo && (
            <Button variant="tonal" icon="undo" onClick={() => setConfirmOpen(true)}>
              Reset data
            </Button>
          )}
          {onExitDemo && (
            <Button variant="text" onClick={onExitDemo}>
              Exit demo
            </Button>
          )}
        </div>
        {storageWarning && (
          <div className="wt-demo-warning" role="status">{storageWarning}</div>
        )}
      </aside>
      <DemoResetModal
        open={confirmOpen}
        busy={busy}
        onConfirm={confirmReset}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
