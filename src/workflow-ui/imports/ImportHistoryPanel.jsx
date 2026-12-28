import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { StateView } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import "./imports-workflow.css";

const KIND_LABELS = {
  statement: { label: "Statement", icon: "description" },
  holdings: { label: "Holdings", icon: "timeline" },
  trades: { label: "Stock trades", icon: "bonds" },
};

// Presentation only: history derivation and recovery verification belong to Core.
export function ImportHistoryPanel({
  batches = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onManageLinks,
  onRequestUndo,
}) {
  const resolvedState = state === "ready" && batches.length === 0 ? "empty" : state;

  return (
    <section className="wt-wf-surface wt-imp-wf" aria-label="Import history">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Import history</h2>
          <span className="wt-caption">
            Counts reflect remaining records only. Undo reverses eligible entries from a single batch.
          </span>
        </div>
      </div>

      <StateView
        state={resolvedState}
        loadingLabel="Loading import history…"
        errorTitle="Import history unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="history"
        emptyTitle="No imports yet"
        emptyMessage="Reviewed bank statements, holdings and broker trade batches will appear here."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Completed import batches">
          {batches.map(batch => {
            const kind = KIND_LABELS[batch.kind] || { label: batch.kind || "Import", icon: "history" };
            const locked = disabled || offline || readOnly;
            return (
              <li key={batch.kind + "-" + batch.id}>
                <article className="wt-imp-hist-item">
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <strong>{batch.account}</strong>
                      <span className="wt-caption">
                        {[batch.importedAtLabel || "Date unavailable", batch.countLabel || (batch.count + (batch.count === 1 ? " record" : " records"))].join(" · ")}
                      </span>
                    </div>
                    <StatusPill label={kind.label} icon={kind.icon} tone="info" />
                  </div>

                  {batch.recoveryWarning && (
                    <StateNotice tone="warning" message={batch.recoveryWarning} />
                  )}

                  {!readOnly && (
                    <div className="wt-wf-actions">
                      {batch.kind === "statement" && onManageLinks && (
                        <Button variant="tonal" icon="link" disabled={locked} onClick={() => onManageLinks(batch)}>
                          Manage links
                        </Button>
                      )}
                      {batch.canUndo === false ? (
                        <StatusPill label="No undo data" icon="lock" tone="neutral" />
                      ) : onRequestUndo && (
                        <Button variant="text" icon="undo" disabled={locked} onClick={() => onRequestUndo(batch)}>
                          {batch.kind === "statement" ? "Undo import" : "Review undo"}
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </StateView>
    </section>
  );
}

export function ImportUndoConfirmDialog({
  batch,
  affectedCountLabel = "",
  linkedPostingsLabel = "",
  affectedGoals = [],
  warning = "",
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  onConfirm,
  onCancel,
  onRetry,
}) {
  const isPending = status === "pending";
  return (
    <Modal
      title={"Undo " + (batch?.kind === "trades" ? "stock import" : batch?.kind === "holdings" ? "holdings import" : "statement import") + "?"}
      onDismiss={isPending ? undefined : onCancel}
      actions={
        <WorkflowDialogActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmVariant="danger"
          confirmIcon="undo"
          confirmLabel="Undo import"
          pendingLabel="Undoing…"
          pending={isPending}
          disabled={disabled}
          offline={offline}
          onConfirm={onConfirm}
          retryLabel={status === "error" && onRetry ? "Retry" : undefined}
          onRetry={status === "error" ? onRetry : undefined}
        />
      }
    >
      <div className="wt-wf-grid-single">
        {batch && (
          <strong>
            {batch.account}{affectedCountLabel ? " · " + affectedCountLabel : ""}
          </strong>
        )}
        <span className="wt-caption">
          Other import batches and manually added entries stay untouched.
        </span>
        {linkedPostingsLabel && (
          <StateNotice tone="warning" icon="link" message={linkedPostingsLabel} />
        )}
        {affectedGoals.length > 0 && (
          <StateNotice tone="warning" title="Linked goals affected">
            <ul>
              {affectedGoals.map((goal, index) => <li key={goal.id || index}>{goal.message}</li>)}
            </ul>
          </StateNotice>
        )}
        {warning && <StateNotice tone="error" message={warning} />}
        {offline && <StateNotice tone="offline" title="Offline" message="Reconnect before undoing this batch." />}
        {status === "error" && (
          <StateNotice
            tone="error"
            title="Undo not confirmed"
            message={statusMessage || "Check for archived accounts or changes on another device before retrying."}
          />
        )}
      </div>
    </Modal>
  );
}

export default ImportHistoryPanel;
