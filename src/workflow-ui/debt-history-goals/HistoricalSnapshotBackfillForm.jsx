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
  submitLabel = "Save past snapshot",
  offline = false,
  disabled = false,
  readOnly = false,
  onChangeField,
  onSubmit,
  onCancel,
  onRetry,
}) {
  const formId = useId();
  const safeDraft = draft && typeof draft === "object" ? draft : {};
  const safeErrors = fieldErrors && typeof fieldErrors === "object" ? fieldErrors : {};
  const safeCurrencies = Array.isArray(currencies) && currencies.length > 0 ? currencies : ["INR", "USD"];
  const isPending = status === "pending";
  const isStale = status === "stale";
  const locked = isPending || isStale || disabled || readOnly;
  const currency = safeDraft.currency || safeCurrencies[0] || "INR";
  const currencyOptions = safeCurrencies.includes(currency) ? safeCurrencies : [currency, ...safeCurrencies];
  const isNegativeNet = Boolean(netPreviewLabel && /^\s*(?:[A-Z]{3}\s+)?[−-]/.test(String(netPreviewLabel)));
  const resolvedSubmitLabel = submitLabel || "Save past snapshot";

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
      {isStale && (
        <StateNotice
          tone="warning"
          icon="warning"
          title="Snapshots changed"
          message={statusMessage || "Refresh the history list and review this snapshot again before saving."}
        />
      )}
      {offline && (
        <StateNotice tone="offline" title="Offline" message="Reconnect to save this historical snapshot." />
      )}

      <div className="wt-dhg-grid-2">
        <TextField
          label="Snapshot date"
          type="date"
          required
          value={safeDraft.date ?? ""}
          disabled={locked}
          error={safeErrors.date}
          onChange={event => onChangeField?.("date", event.target.value)}
        />
        <SelectField
          label="Currency"
          value={currency}
          disabled={locked}
          error={safeErrors.currency}
          onChange={event => onChangeField?.("currency", event.target.value)}
        >
          {currencyOptions.map(code => <option key={code} value={code}>{code}</option>)}
        </SelectField>
        <TextField
          label={"Total assets (" + currency + ")"}
          inputMode="decimal"
          required
          placeholder="0.00"
          value={safeDraft.assets ?? ""}
          disabled={locked}
          error={safeErrors.assets}
          onChange={event => onChangeField?.("assets", event.target.value)}
        />
        <TextField
          label={"Total liabilities (" + currency + ")"}
          inputMode="decimal"
          placeholder="0.00"
          value={safeDraft.liabilities ?? ""}
          disabled={locked || Boolean(safeDraft.liabilitiesUnknown)}
          error={safeErrors.liabilities}
          onChange={event => onChangeField?.("liabilities", event.target.value)}
        />
      </div>

      <Checkbox
        checked={Boolean(safeDraft.liabilitiesUnknown)}
        disabled={locked}
        onChange={checked => onChangeField?.("liabilitiesUnknown", checked)}
      >
        Liabilities unknown for this date (mark breakdown incomplete instead of assuming zero)
      </Checkbox>

      <TextField
        label="Source / note"
        maxLength={120}
        required
        placeholder="e.g. Annual statement summary"
        hint="Required. Record where these historical totals came from."
        value={safeDraft.source ?? ""}
        disabled={locked}
        error={safeErrors.source}
        onChange={event => onChangeField?.("source", event.target.value)}
      />

      {(netPreviewLabel || safeDraft.liabilitiesUnknown) && (
        <div className="wt-dhg-metric" role="status">
          <div className="wt-wf-title-row">
            <span className="wt-caption">
              {safeDraft.liabilitiesUnknown
                ? "Preview incomplete (" + currency + ")"
                : "Preview net worth (" + currency + ")"}
            </span>
            {isNegativeNet && <StatusPill label="Negative net" icon="warning" tone="error" />}
            {safeDraft.liabilitiesUnknown && <StatusPill label="Liabilities unknown" icon="info" tone="warning" />}
          </div>
          {netPreviewLabel ? (
            <strong>
              <MoneyValue value={netPreviewLabel} tone={isNegativeNet ? "error" : undefined} wrap />
            </strong>
          ) : (
            <span className="wt-caption">Net worth is left blank when liabilities are unknown.</span>
          )}
        </div>
      )}

      {safeErrors.form && <StateNotice tone="error" message={safeErrors.form} />}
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
        confirmLabel={resolvedSubmitLabel}
        pendingLabel="Saving…"
        pending={isPending}
        disabled={disabled || isStale}
        offline={offline}
        readOnly={readOnly}
      />
    </form>
  );
}

export default HistoricalSnapshotBackfillForm;
