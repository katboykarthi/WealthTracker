import { useId } from "react";
import { TextAreaField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { BalancePreviewCard } from "../accounts-preview/BalancePreviewCard";
import { StateNotice } from "../shared/StateNotice";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import "./account-management.css";

// Presentation only: adjustment event creation and projected balance come from Core.
export function BalanceAdjustmentDialog({
  account,
  draft = {},
  balancePreview = null,
  fieldErrors = {},
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onChangeField,
  onConfirm,
  onCancel,
  onRetry,
}) {
  const formId = useId();
  const isPending = status === "pending";
  const locked = isPending || disabled || readOnly;

  return (
    <Modal
      title="Adjust account balance"
      onDismiss={isPending ? undefined : onCancel}
      backWarning="Discard this balance adjustment draft?"
      actions={
        <WorkflowDialogActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmType="submit"
          confirmForm={formId}
          confirmLabel="Confirm adjustment"
          pendingLabel="Saving adjustment…"
          pending={isPending}
          disabled={disabled}
          offline={offline}
          readOnly={readOnly}
          retryLabel={status === "error" && onRetry ? "Retry" : undefined}
          onRetry={status === "error" ? onRetry : undefined}
        />
      }
    >
      <form
        id={formId}
        className="wt-wf-grid-single"
        noValidate
        onSubmit={event => {
          event.preventDefault();
          if (locked || offline) return;
          onConfirm?.();
        }}
      >
        <span className="wt-caption">
          Recording a balance adjustment adds a dated entry with your reason. The original opening balance stays unchanged.
        </span>

        {offline && (
          <StateNotice tone="offline" title="Offline" message="Reconnect to save this adjustment. Your input stays intact." />
        )}

        <TextField
          label={"Signed adjustment amount (" + (account?.currency || "INR") + ")"}
          inputMode="decimal"
          placeholder="e.g. -250.00 or 500.00"
          value={draft.amount ?? ""}
          disabled={locked}
          required
          error={fieldErrors.amount}
          hint="Use a leading minus sign to decrease the balance."
          onChange={event => onChangeField?.("amount", event.target.value)}
        />

        <TextField
          label="Adjustment date"
          type="date"
          value={draft.date ?? ""}
          disabled={locked}
          required
          error={fieldErrors.date}
          onChange={event => onChangeField?.("date", event.target.value)}
        />

        <TextAreaField
          label="Reason"
          maxLength={120}
          rows={2}
          required
          placeholder="e.g. Unrecorded bank fee or interest credit"
          value={draft.reason ?? ""}
          disabled={locked}
          error={fieldErrors.reason}
          onChange={event => onChangeField?.("reason", event.target.value)}
        />

        {balancePreview && (
          <BalancePreviewCard {...balancePreview} title="Projected balance after adjustment" offline={offline} />
        )}

        {fieldErrors.form && <StateNotice tone="error" title="Check adjustment" message={fieldErrors.form} />}
        {status === "error" && (
          <StateNotice
            tone="error"
            title="Adjustment not saved"
            message={statusMessage || "Your draft is preserved. Retry or check sync status."}
          />
        )}
      </form>
    </Modal>
  );
}

export default BalanceAdjustmentDialog;
