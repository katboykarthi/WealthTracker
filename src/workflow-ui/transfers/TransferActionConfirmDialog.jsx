import Icon from "../../design-system/Icon";
import { TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import "./transfers.css";

// Presentation only: confirms creating, correcting (comparing old vs new legs) or reversing a paired transfer.
export function TransferActionConfirmDialog({
  action = "confirm",
  original = null,
  proposed = null,
  reversalDate = "",
  reversalDateError = "",
  onChangeReversalDate,
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  onConfirm,
  onCancel,
  onRetry,
}) {
  const isPending = status === "pending";
  const isReverse = action === "reverse";
  const isCorrect = action === "correct";
  const title = isReverse
    ? "Reverse this transfer?"
    : isCorrect
      ? "Review transfer correction"
      : "Confirm transfer";

  return (
    <Modal
      title={title}
      wide={isCorrect}
      onDismiss={isPending ? undefined : onCancel}
      actions={
        <WorkflowDialogActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmVariant={isReverse ? "danger" : "filled"}
          confirmIcon={isReverse ? "undo" : "check"}
          confirmLabel={isReverse ? "Reverse both legs" : isCorrect ? "Apply correction" : "Confirm transfer"}
          pendingLabel={isReverse ? "Reversing…" : "Saving…"}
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
        {isReverse && (
          <StateNotice
            tone="warning"
            icon="undo"
            message="Both the debit and credit postings will be reversed together. The original transfer stays in history for audit."
          />
        )}
        {isCorrect && (
          <StateNotice
            tone="info"
            icon="compare"
            message="The original pair is reversed before posting the replacement legs. Both steps remain visible in history."
          />
        )}

        {isCorrect && original && proposed ? (
          <div className="wt-xfer-compare">
            <div className="wt-xfer-compare-box">
              <h3>Original transfer</h3>
              <span className="wt-xfer-flow wt-caption">{original.fromAccountName} <Icon name="arrowForward" size={14} /> {original.toAccountName}</span>
              <span className="wt-caption">Debit: <MoneyValue value={original.debitAmountLabel} wrap /> · {original.debitDate}</span>
              <span className="wt-caption">Credit: <MoneyValue value={original.creditAmountLabel} wrap /> · {original.creditDate}</span>
            </div>
            <div className="wt-xfer-compare-box">
              <h3>Corrected transfer</h3>
              <span className="wt-xfer-flow wt-caption">{proposed.fromAccountName} <Icon name="arrowForward" size={14} /> {proposed.toAccountName}</span>
              <span className="wt-caption">Debit: <MoneyValue value={proposed.debitAmountLabel} wrap /> · {proposed.debitDate}</span>
              <span className="wt-caption">Credit: <MoneyValue value={proposed.creditAmountLabel} wrap /> · {proposed.creditDate}</span>
            </div>
          </div>
        ) : (original || proposed) && (
          <div className="wt-xfer-compare-box">
            <h3 className="wt-xfer-flow">{(proposed || original).fromAccountName} <Icon name="arrowForward" size={16} /> {(proposed || original).toAccountName}</h3>
            <span className="wt-caption">Debit: <MoneyValue value={(proposed || original).debitAmountLabel} tone="error" wrap /> · {(proposed || original).debitDate}</span>
            <span className="wt-caption">Credit: <MoneyValue value={(proposed || original).creditAmountLabel} tone="success" wrap /> · {(proposed || original).creditDate}</span>
            {(proposed || original).fxLabel && <span className="wt-caption">{(proposed || original).fxLabel}</span>}
          </div>
        )}

        {(isReverse || isCorrect) && onChangeReversalDate && (
          <TextField
            label="Reversal posting date"
            type="date"
            value={reversalDate}
            disabled={isPending || disabled}
            required
            error={reversalDateError}
            onChange={event => onChangeReversalDate(event.target.value)}
          />
        )}

        {offline && <StateNotice tone="offline" title="Offline" message="Connect to confirm this action." />}
        {status === "error" && (
          <StateNotice
            tone="error"
            title="Action not confirmed"
            message={statusMessage || "Check sync status and try again."}
          />
        )}
      </div>
    </Modal>
  );
}

export default TransferActionConfirmDialog;
