import { useId } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { SelectField, TextField } from "../../design-system/components/Controls";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./debt-history-goals.css";

// Presentation only: net-total calculation, same-day conflict detection and snapshot persistence belong to Core.
export function HistoricalSnapshotBackfillForm({
  draft = {},
  currencies = ["INR", "USD"],
  netPreviewLabel = "",
  sameDayWarning = "",
  fieldErrors = {},
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onChangeField,
  onSubmit,
  onCancel,
  onRetry,
}) {
  const formId = useId();
  const isPending = status === "pending";
  const locked = isPending || disabled || readOnly;
  const currency = draft.currency || currencies[0] || "INR";

  if (status === "loading") {
    return <LoadingSkeleton label="Loading historical snapshot form" rows={4} />;
  }

  return (
    <form
      id={formId}
      className="wt-wf-surface wt-dhg-panel"
      noValidate
      aria-busy={isPending || undefined}
      onSubmit={event => {
        event.preventDefault();
        if (locked || offline) return;
        onSubmit?.();
      }}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Add past net worth snapshot</h2>
          <span className="wt-caption">
            Historical totals are stored independently and never alter your current holdings, loans or account balances.
          </span>
        </div>
        <StatusPill label="Past entry" icon="history" tone="info" />
      </div>

      {sameDayWarning && (
        <StateNotice tone="warning" icon="warning" title="Same-day snapshot exists" message={sameDayWarning} />
      )}
      {offline && (
        <StateNotice tone="offline" title="Offline" message="Reconnect to save this historical snapshot." />
      )}

      <div className="wt-dhg-grid-2">
        <TextField
          label="Snapshot date"
          type="date"
          required
          value={draft.date ?? ""}
          disabled={locked}
          error={fieldErrors.date}
          onChange={event => onChangeField?.("date", event.target.value)}
        />
        <SelectField
          label="Currency"
          value={currency}
          disabled={locked}
          error={fieldErrors.currency}
          onChange={event => onChangeField?.("currency", event.target.value)}
        >
          {currencies.map(code => <option key={code} value={code}>{code}</option>)}
        </SelectField>
        <TextField
          label={"Total assets (" + currency + ")"}
          inputMode="decimal"
          required
          placeholder="0.00"
          value={draft.assets ?? ""}
          disabled={locked}
          error={fieldErrors.assets}
          onChange={event => onChangeField?.("assets", event.target.value)}
        />
        <TextField
          label={"Total liabilities (" + currency + ")"}
          inputMode="decimal"
          placeholder="0.00"
          value={draft.liabilities ?? ""}
          disabled={locked || Boolean(draft.liabilitiesUnknown)}
          error={fieldErrors.liabilities}
          onChange={event => onChangeField?.("liabilities", event.target.value)}
        />
      </div>

      <Checkbox
        checked={Boolean(draft.liabilitiesUnknown)}
        disabled={locked}
        onChange={checked => onChangeField?.("liabilitiesUnknown", checked)}
      >
        Liabilities unknown for this date (mark breakdown incomplete instead of assuming zero)
      </Checkbox>

      <TextField
        label="Source / note"
        maxLength={120}
        placeholder="e.g. Annual statement summary"
        value={draft.source ?? ""}
        disabled={locked}
        error={fieldErrors.source}
        onChange={event => onChangeField?.("source", event.target.value)}
      />

      {netPreviewLabel && (
        <div className="wt-dhg-metric" role="status">
          <span className="wt-caption">Preview net worth ({currency})</span>
          <strong><MoneyValue value={netPreviewLabel} wrap /></strong>
        </div>
      )}

      {fieldErrors.form && <StateNotice tone="error" message={fieldErrors.form} />}
      {status === "error" && (
        <StateNotice
          tone="error"
          title="Snapshot not saved"
          message={statusMessage || "Your draft is preserved. Retry when ready."}
          actionLabel={onRetry ? "Retry" : undefined}
          onAction={onRetry}
          disabled={isPending || offline || disabled}
        />
      )}
      {status === "success" && (
        <StateNotice tone="success" message={statusMessage || "Past snapshot saved without changing current positions."} />
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmType="submit"
        confirmLabel="Save past snapshot"
        pendingLabel="Saving…"
        pending={isPending}
        disabled={disabled}
        offline={offline}
        readOnly={readOnly}
      />
    </form>
  );
}

export default HistoricalSnapshotBackfillForm;
