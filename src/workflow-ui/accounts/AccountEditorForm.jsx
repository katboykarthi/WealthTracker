import { useId } from "react";
import { SelectField, TextAreaField, TextField } from "../../design-system/components/Controls";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import "./account-management.css";

const DEFAULT_TYPES = [
  { id: "savings", label: "Savings" },
  { id: "current", label: "Current" },
  { id: "cash", label: "Cash" },
  { id: "wallet", label: "Wallet" },
  { id: "credit_card", label: "Credit card" },
  { id: "investment", label: "Investment" },
  { id: "brokerage", label: "Brokerage" },
  { id: "foreign_currency", label: "Foreign currency" },
  { id: "other", label: "Other" },
];

// Presentation only: account IDs, minor-unit conversion, duplicate checks and persistence belong to Core.
export function AccountEditorForm({
  editing = false,
  draft = {},
  accountTypes = DEFAULT_TYPES,
  currencies = ["INR", "USD"],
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
  const currencyOptions = currencies.includes(currency) ? currencies : [currency, ...currencies];

  if (status === "loading") {
    return <LoadingSkeleton label="Loading account editor" rows={4} />;
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (locked || (offline && !onRetry)) return;
    onSubmit?.();
  }

  return (
    <form id={formId} className="wt-wf-surface wt-acct-mgr" onSubmit={handleSubmit} noValidate aria-busy={isPending || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>{editing ? "Edit account" : "Add account"}</h2>
          <span className="wt-caption">
            Never enter banking passwords, PINs or OTPs. Optional last four digits help distinguish similar accounts.
          </span>
        </div>
      </div>

      {offline && (
        <StateNotice tone="offline" title="You are offline" message="Your entries remain here. Connect to save this account." />
      )}
      {readOnly && (
        <StateNotice tone="neutral" icon="lock" title="Read-only" message="Account details cannot be changed right now." />
      )}

      {editing && (
        <StateNotice
          tone="info"
          icon="lock"
          message="Opening balance, balance date and currency are locked after creation so history stays reconciled. Use Adjust balance to record a difference."
        />
      )}

      <div className="wt-acct-editor-grid">
        <TextField
          label="Account name"
          maxLength={80}
          value={draft.name ?? ""}
          disabled={locked}
          required
          error={fieldErrors.name}
          onChange={event => onChangeField?.("name", event.target.value)}
        />
        <SelectField
          label="Account type"
          value={draft.type ?? accountTypes[0]?.id ?? "savings"}
          disabled={locked}
          error={fieldErrors.type}
          onChange={event => onChangeField?.("type", event.target.value)}
        >
          {accountTypes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </SelectField>
        <TextField
          label="Institution or group (optional)"
          maxLength={80}
          value={draft.group ?? ""}
          disabled={locked}
          error={fieldErrors.group}
          onChange={event => onChangeField?.("group", event.target.value)}
        />
        <TextField
          label="Last four digits (optional)"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={draft.lastFour ?? ""}
          disabled={locked}
          error={fieldErrors.lastFour}
          hint="Only the last four digits."
          onChange={event => onChangeField?.("lastFour", event.target.value)}
        />
        <SelectField
          label="Currency"
          value={currency}
          disabled={locked || editing}
          error={fieldErrors.currency}
          onChange={event => onChangeField?.("currency", event.target.value)}
        >
          {currencyOptions.map(code => <option key={code} value={code}>{code}</option>)}
        </SelectField>
        <TextField
          label={"Opening balance (" + currency + ")"}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={draft.openingBalance ?? ""}
          disabled={locked || editing}
          required={!editing}
          error={fieldErrors.openingBalance}
          onChange={event => onChangeField?.("openingBalance", event.target.value)}
        />
        <TextField
          label="Opening balance date"
          type="date"
          value={draft.balanceDate ?? ""}
          disabled={locked || editing}
          required={!editing}
          error={fieldErrors.balanceDate}
          onChange={event => onChangeField?.("balanceDate", event.target.value)}
        />
      </div>

      <TextAreaField
        label="Notes (optional)"
        maxLength={255}
        rows={2}
        value={draft.notes ?? ""}
        disabled={locked}
        error={fieldErrors.notes}
        onChange={event => onChangeField?.("notes", event.target.value)}
      />

      {fieldErrors.form && <StateNotice tone="error" title="Check account details" message={fieldErrors.form} />}
      {status === "error" && (
        <StateNotice
          tone="error"
          title="Could not save account"
          message={statusMessage || "Your inputs are still here. Retry when ready."}
          actionLabel={onRetry ? "Retry save" : undefined}
          onAction={onRetry}
          disabled={isPending || offline}
        />
      )}
      {status === "success" && (
        <StateNotice tone="success" title={editing ? "Account updated" : "Account created"} message={statusMessage} />
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmType="submit"
        confirmLabel={editing ? "Save account" : "Create account"}
        pendingLabel="Saving…"
        pending={isPending}
        disabled={disabled}
        offline={offline}
        readOnly={readOnly}
      />
    </form>
  );
}

export default AccountEditorForm;
