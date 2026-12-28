import { useId } from "react";
import { TextField } from "../../design-system/components/Controls";
import { AccountSelector } from "../accounts-preview/AccountSelector";
import { BalancePreviewCard } from "../accounts-preview/BalancePreviewCard";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import "./transfers.css";

// Presentation only: cross-currency quoting, leg math, rounding and persistence belong to Core.
export function TransferForm({
  accounts = [],
  accountsLoading = false,
  accountsError = "",
  onRetryAccounts,
  draft = {},
  sourceCurrency = "INR",
  destinationCurrency = "INR",
  isCrossCurrency = false,
  fxSummary = null,
  debitPreview = null,
  creditPreview = null,
  validationErrors = {},
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onChangeField,
  onCreateAccount,
  onSubmit,
  onCancel,
  onRetry,
}) {
  const formId = useId();
  const isPending = status === "pending";
  const locked = isPending || disabled || readOnly;
  const sameAccount = Boolean(draft.fromAccountId && draft.fromAccountId === draft.toAccountId);

  if (status === "loading") {
    return <LoadingSkeleton label="Loading transfer form" rows={5} />;
  }

  const badge = status === "pending" ? { label: "Pending", icon: "pending", tone: "info" }
    : status === "success" ? { label: "Completed", icon: "checkCircle", tone: "success" }
      : status === "error" || sameAccount || validationErrors.form ? { label: "Invalid", icon: "error", tone: "error" }
        : { label: "Draft", icon: "compare", tone: "neutral" };

  return (
    <form
      id={formId}
      className="wt-wf-surface wt-xfer"
      noValidate
      aria-busy={isPending || undefined}
      onSubmit={event => {
        event.preventDefault();
        if (locked || offline || sameAccount) return;
        onSubmit?.();
      }}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Transfer between accounts</h2>
          <span className="wt-caption">
            Moves funds between two accounts without counting as income or spending.
          </span>
        </div>
        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />
      </div>

      {offline && (
        <StateNotice tone="offline" title="Offline" message="Your transfer draft is preserved. Reconnect to submit." />
      )}
      {readOnly && (
        <StateNotice tone="neutral" icon="lock" title="Read-only" message="Transfers are disabled in this view." />
      )}

      <div className="wt-xfer-route">
        <AccountSelector
          label="From account"
          accounts={accounts}
          value={draft.fromAccountId ?? ""}
          loading={accountsLoading}
          error={accountsError}
          onRetry={onRetryAccounts}
          offline={offline}
          disabled={locked}
          readOnly={readOnly}
          required
          fieldError={validationErrors.fromAccountId}
          onCreateAccount={onCreateAccount}
          onChange={value => onChangeField?.("fromAccountId", value)}
        />
        <AccountSelector
          label="To account"
          accounts={accounts}
          value={draft.toAccountId ?? ""}
          loading={accountsLoading}
          error={accountsError}
          onRetry={onRetryAccounts}
          offline={offline}
          disabled={locked}
          readOnly={readOnly}
          required
          fieldError={validationErrors.toAccountId || (sameAccount ? "Choose a different destination account." : "")}
          onCreateAccount={onCreateAccount}
          onChange={value => onChangeField?.("toAccountId", value)}
        />
      </div>

      <div className="wt-wf-grid-2">
        <TextField
          label={"Amount sent (" + sourceCurrency + ")"}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={draft.amount ?? ""}
          disabled={locked}
          required
          error={validationErrors.amount}
          onChange={event => onChangeField?.("amount", event.target.value)}
        />
        <TextField
          label="Transfer date"
          type="date"
          value={draft.date ?? ""}
          disabled={locked}
          required
          error={validationErrors.date}
          onChange={event => onChangeField?.("date", event.target.value)}
        />
      </div>

      {isCrossCurrency && (
        <div className="wt-xfer-fx">
          <div className="wt-wf-surface-header">
            <h3>Cross-currency details</h3>
            <StatusPill label={sourceCurrency + " → " + destinationCurrency} icon="compare" tone="info" />
          </div>
          <div className="wt-wf-grid-2">
            <TextField
              label={"Amount received (" + destinationCurrency + ")"}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={draft.receivedAmount ?? ""}
              disabled={locked}
              required
              error={validationErrors.receivedAmount}
              hint="Actual amount credited to the destination account."
              onChange={event => onChangeField?.("receivedAmount", event.target.value)}
            />
            <TextField
              label={"Exchange rate (optional · " + destinationCurrency + " per " + sourceCurrency + ")"}
              inputMode="decimal"
              autoComplete="off"
              maxLength={31}
              value={draft.exchangeRate ?? ""}
              disabled={locked}
              error={validationErrors.exchangeRate}
              hint="Leave blank if no reference rate is recorded."
              onChange={event => onChangeField?.("exchangeRate", event.target.value)}
            />
            <TextField
              label="Rate source (optional)"
              maxLength={80}
              value={draft.rateSource ?? ""}
              disabled={locked}
              error={validationErrors.rateSource}
              onChange={event => onChangeField?.("rateSource", event.target.value)}
            />
            <TextField
              label="Rate date (optional)"
              type="date"
              value={draft.rateDate ?? ""}
              disabled={locked}
              error={validationErrors.rateDate}
              onChange={event => onChangeField?.("rateDate", event.target.value)}
            />
          </div>

          {fxSummary && (
            <div className="wt-xfer-fx-summary" aria-live="polite">
              <div>
                <span>Quoted amount</span>
                <strong><MoneyValue value={fxSummary.quotedAmountLabel} /></strong>
              </div>
              {fxSummary.differenceLabel && (
                <div>
                  <span>Received minus quote</span>
                  <strong><MoneyValue value={fxSummary.differenceLabel} /></strong>
                </div>
              )}
              {fxSummary.residualLabel && (
                <div>
                  <span>Rounding difference</span>
                  <MoneyValue value={fxSummary.residualLabel} />
                </div>
              )}
              <span className="wt-caption">
                Only the actual received amount changes the destination balance.
              </span>
            </div>
          )}
        </div>
      )}

      <TextField
        label="Note (optional)"
        maxLength={80}
        value={draft.note ?? ""}
        disabled={locked}
        error={validationErrors.note}
        onChange={event => onChangeField?.("note", event.target.value)}
      />

      {(debitPreview || creditPreview) && (
        <div className="wt-wf-grid-2">
          {debitPreview && <BalancePreviewCard {...debitPreview} title="Debit preview (from)" offline={offline} />}
          {creditPreview && <BalancePreviewCard {...creditPreview} title="Credit preview (to)" offline={offline} />}
        </div>
      )}

      {validationErrors.form && <StateNotice tone="error" title="Invalid transfer" message={validationErrors.form} />}
      {status === "error" && (
        <StateNotice
          tone="error"
          title="Transfer not saved"
          message={statusMessage || "Your draft is preserved. Retry when ready."}
          actionLabel={onRetry ? "Retry" : undefined}
          onAction={onRetry}
          disabled={isPending || offline}
        />
      )}
      {status === "success" && (
        <StateNotice tone="success" title="Transfer completed" message={statusMessage || "Both account balances were updated together."} />
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmType="submit"
        confirmLabel="Review & transfer"
        pendingLabel="Transferring…"
        pending={isPending}
        disabled={disabled || sameAccount}
        offline={offline}
        readOnly={readOnly}
      />
    </form>
  );
}

export default TransferForm;
