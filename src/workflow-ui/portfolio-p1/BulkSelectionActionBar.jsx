import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-p1.css";

// Presentation only: batch eligibility, linked-goal blocks and commit checks belong to Core.
export function BulkSelectionActionBar({
  selectedCount = 0,
  blockedCount = 0,
  onClear,
  onBulkTag,
  onBulkChangeClass,
  onBulkDelete,
  offline = false,
  disabled = false,
  readOnly = false,
  confirmDialog = null,
}) {
  if (selectedCount === 0 && !confirmDialog) return null;
  const locked = disabled || offline || readOnly;

  return (
    <>
      {selectedCount > 0 && (
        <div className="wt-pf-bulk-bar" role="region" aria-label="Bulk selection actions">
          <div className="wt-wf-title-row">
            <strong>{selectedCount} selected</strong>
            {blockedCount > 0 && (
              <StatusPill label={blockedCount + " blocked"} icon="warning" tone="warning" />
            )}
          </div>
          <div className="wt-wf-actions">
            {onClear && <Button variant="text" disabled={disabled} onClick={onClear}>Clear</Button>}
            {!readOnly && onBulkTag && (
              <Button variant="tonal" disabled={locked} onClick={onBulkTag}>Add tags</Button>
            )}
            {!readOnly && onBulkChangeClass && (
              <Button variant="tonal" disabled={locked} onClick={onBulkChangeClass}>Change class</Button>
            )}
            {!readOnly && onBulkDelete && (
              <Button variant="danger" icon="remove" disabled={locked} onClick={onBulkDelete}>
                Delete selected
              </Button>
            )}
          </div>
        </div>
      )}

      {confirmDialog && (
        <Modal
          title={confirmDialog.title || "Confirm bulk action"}
          onDismiss={confirmDialog.pending ? undefined : confirmDialog.onCancel}
          actions={
            <WorkflowDialogActions
              cancelLabel="Cancel"
              onCancel={confirmDialog.onCancel}
              confirmVariant={confirmDialog.destructive ? "danger" : "filled"}
              confirmLabel={confirmDialog.confirmLabel || "Apply changes"}
              pendingLabel="Applying…"
              pending={confirmDialog.pending}
              disabled={confirmDialog.blockedCount > 0 && confirmDialog.blocksAll}
              offline={offline}
              onConfirm={confirmDialog.onConfirm}
            />
          }
        >
          <div className="wt-wf-grid-single">
            <span className="wt-caption">{confirmDialog.description}</span>
            {confirmDialog.blockedItems?.length > 0 && (
              <StateNotice tone="warning" title="Protected items">
                <ul>
                  {confirmDialog.blockedItems.map(item => (
                    <li key={item.id}>{item.label} — {item.reason}</li>
                  ))}
                </ul>
              </StateNotice>
            )}
            {confirmDialog.error && <StateNotice tone="error" message={confirmDialog.error} />}
          </div>
        </Modal>
      )}
    </>
  );
}

export default BulkSelectionActionBar;
