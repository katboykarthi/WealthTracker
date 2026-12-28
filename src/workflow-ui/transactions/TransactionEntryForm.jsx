import { useId } from "react";
import { Button, ChoiceGroup, SelectField, TextAreaField, TextField } from "../../design-system/components/Controls";
import { AccountSelector } from "../accounts-preview/AccountSelector";
import { BalancePreviewCard } from "../accounts-preview/BalancePreviewCard";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import { WorkflowDialogActions } from "../shared/MoneyValue";
import "./transaction-entry.css";

const DEFAULT_TREATMENTS = {
  income: [
    { id: "standard", label: "Income", icon: "income" },
    { id: "refund", label: "Refund", icon: "undo" },
    { id: "transfer", label: "Transfer", icon: "money" },
  ],
  expense: [
    { id: "standard", label: "Expense", icon: "expense" },
    { id: "transfer", label: "Transfer", icon: "money" },
  ],
};

// Presentation only: validation, date rules, account linking and persistence belong to Core.
export function TransactionEntryForm({
  mode = "expense",
  editing = false,
  draft = {},
  currencies = ["INR", "USD"],
  accounts = [],
  accountsLoading = false,
  accountsError = "",
  onRetryAccounts,
  categories = [],
  treatments,
  balancePreview = null,
  linkedState = null,
  validationErrors = {},
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onChangeField,
  onEnableExactDate,
  onSubmit,
  onCancel,
  onRetry,
  onCreateAccount,
  onCreateCategory,
  onKeepUnlinked,
}) {
  const formId = useId();
  const isIncome = mode === "income";
  const isPending = status === "pending";
  const isLoading = status === "loading";
  const locked = isPending || disabled || readOnly;
  const treatmentOptions = treatments || DEFAULT_TREATMENTS[isIncome ? "income" : "expense"];
  const currency = draft.currency || currencies[0] || "INR";
  const treatment = draft.treatment || "standard";
  const datePrecision = draft.datePrecision || "day";
  const currencyOptions = currencies.includes(currency) ? currencies : [currency, ...currencies];
  const isReportTransfer = treatment === "transfer";
  const linkedLocked = linkedState?.status === "linked" && Boolean(linkedState?.locksAmount);

  function handleSubmit(event) {
    event.preventDefault();
    if (locked || isLoading || offline) return;
    onSubmit?.();
  }

  if (isLoading) {
    return (
      <div className="wt-tx-form">
        <LoadingSkeleton label={"Loading " + (isIncome ? "income" : "expense") + " entry form"} rows={5} />
      </div>
    );
  }

  const effectivePreview = balancePreview || {
    mode: draft.accountId && !isReportTransfer ? "unavailable" : "unlinked",
    currency,
    amountLabel: draft.amount ? (isIncome ? "+" : "−") + currency + " " + draft.amount : "",
    amountTone: isIncome ? "success" : "error",
    unlinkedExplanation: isReportTransfer
      ? "Marking this entry as a transfer excludes it from spending and income reports. It does not move funds between accounts."
      : "No account is selected. Only your " + (isIncome ? "income" : "spending") + " report changes.",
  };

  const linkStatus = linkedState?.status || (draft.accountId ? "linked" : "unlinked");
  const showMonthBanner = datePrecision === "month";

  return (
    <form id={formId} className="wt-tx-form" onSubmit={handleSubmit} noValidate aria-busy={isPending || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>{editing ? (isIncome ? "Edit income" : "Edit expense") : (isIncome ? "Log income" : "Log expense")}</h2>
          <span className="wt-caption">
            {editing ? "Update details without losing the original record ID or date precision." : "Put amount and date first, then choose an optional account."}
          </span>
        </div>
        <StatusPill
          label={
            readOnly ? "Read-only"
              : linkStatus === "conflict" ? "Link conflict"
                : linkStatus === "linked" ? "Linked"
                  : showMonthBanner ? "Month-only" : "Unlinked"
          }
          icon={
            readOnly ? "lock"
              : linkStatus === "conflict" ? "error"
                : linkStatus === "linked" ? "link"
                  : showMonthBanner ? "calendar" : "unlink"
          }
          tone={
            readOnly ? "neutral"
              : linkStatus === "conflict" ? "error"
                : linkStatus === "linked" ? "info"
                  : showMonthBanner ? "warning" : "neutral"
          }
        />
      </div>

      {offline && (
        <StateNotice
          tone="offline"
          title="You are offline"
          message="Your draft is kept here. Saving requires an active connection."
        />
      )}

      {readOnly && (
        <StateNotice
          tone="neutral"
          icon="lock"
          title="Read-only record"
          message="You can review this entry here, but changes are disabled."
        />
      )}

      {linkedState && linkedState.status === "linked" && (
        <div className="wt-tx-link-banner" data-status="linked" role="status">
          <div className="wt-tx-link-meta">
            <strong>{linkedState.label || "Linked to account"}</strong>
            <span>{linkedState.detail || (linkedState.accountLabel ? "Posted in " + linkedState.accountLabel + "." : "Updates both reports and account history.")}</span>
          </div>
          <div className="wt-tx-link-actions">
            {linkedState.onViewAccount && (
              <Button variant="text" onClick={linkedState.onViewAccount}>View account</Button>
            )}
            {linkedState.onReverseLink && !readOnly && (
              <Button variant="text" disabled={locked || offline} onClick={linkedState.onReverseLink}>
                {linkedState.reversalActionLabel || "Reverse link"}
              </Button>
            )}
          </div>
        </div>
      )}

      {linkedState && linkedState.status === "conflict" && (
        <div className="wt-tx-link-banner" data-status="conflict" role="alert">
          <div className="wt-tx-link-meta">
            <strong>{linkedState.label || "Linked record mismatch"}</strong>
            <span>{linkedState.detail || "This entry changed after linking. Reverse the account posting before editing the amount."}</span>
          </div>
          {linkedState.onReverseLink && !readOnly && (
            <Button variant="tonal" disabled={locked || offline} onClick={linkedState.onReverseLink}>
              {linkedState.reversalActionLabel || "Reverse posting"}
            </Button>
          )}
        </div>
      )}

      {showMonthBanner && (
        <div className="wt-tx-link-banner" data-status="month_only" role="status">
          <div className="wt-tx-link-meta">
            <strong>Legacy month-only record</strong>
            <span>No exact payment day is stored. Leaving it unchanged keeps the month precision intact.</span>
          </div>
          {onEnableExactDate && !readOnly && (
            <Button variant="text" disabled={locked} onClick={onEnableExactDate}>
              Add exact payment date
            </Button>
          )}
        </div>
      )}

      <div className="wt-tx-layout">
        <div className="wt-tx-fields">
          <div className="wt-tx-row-amount">
            <SelectField
              label="Currency"
              value={currency}
              disabled={locked || editing || linkedLocked}
              error={validationErrors.currency}
              onChange={event => onChangeField?.("currency", event.target.value)}
            >
              {currencyOptions.map(code => <option key={code} value={code}>{code}</option>)}
            </SelectField>

            <TextField
              label={"Amount (" + currency + ")"}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={draft.amount ?? ""}
              disabled={locked || linkedLocked}
              required
              error={validationErrors.amount}
              hint={linkedLocked ? "Reverse the account link before changing this amount." : undefined}
              onChange={event => onChangeField?.("amount", event.target.value)}
            />
          </div>

          {datePrecision === "day" ? (
            <TextField
              label="Payment date"
              type="date"
              value={draft.paymentDate ?? ""}
              disabled={locked}
              required
              error={validationErrors.paymentDate}
              onChange={event => onChangeField?.("paymentDate", event.target.value)}
            />
          ) : (
            <TextField
              label="Reporting month"
              type="month"
              value={draft.month ?? ""}
              disabled={locked}
              error={validationErrors.month}
              hint="Changing the month keeps this as a month-only record unless you add an exact day."
              onChange={event => onChangeField?.("month", event.target.value)}
            />
          )}

          <TextField
            label={isIncome ? "Income source / description" : "Merchant / description"}
            maxLength={255}
            value={draft.name ?? ""}
            disabled={locked}
            required
            error={validationErrors.name}
            onChange={event => onChangeField?.("name", event.target.value)}
          />

          <ChoiceGroup
            label="Transaction treatment"
            options={treatmentOptions}
            value={treatment}
            disabled={locked}
            onChange={value => onChangeField?.("treatment", value)}
          />
          {validationErrors.treatment && (
            <span className="wt-acct-sel-error" role="alert">{validationErrors.treatment}</span>
          )}
          {treatment === "transfer" && (
            <StateNotice
              tone="info"
              icon="money"
              message="Report exclusion only: this removes the entry from income and spending totals. Use Transfers to move money between two accounts."
            />
          )}
          {treatment === "refund" && (
            <StateNotice
              tone="info"
              icon="undo"
              message="Refunds reduce expenses in the selected period while keeping the original purchase record intact."
            />
          )}

          <div className="wt-tx-category-row">
            <SelectField
              label="Category"
              value={draft.categoryId ?? ""}
              disabled={locked}
              error={validationErrors.categoryId}
              onChange={event => onChangeField?.("categoryId", event.target.value)}
            >
              <option value="">Uncategorized</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id} disabled={cat.archived}>
                  {cat.label}{cat.archived ? " (Archived)" : ""}
                </option>
              ))}
            </SelectField>
            {onCreateCategory && !readOnly && (
              <Button variant="tonal" icon="add" disabled={locked || offline} onClick={onCreateCategory}>
                New category
              </Button>
            )}
          </div>

          <AccountSelector
            label="Account (optional)"
            accounts={accounts}
            value={draft.accountId ?? ""}
            allowUnlinked
            unlinkedLabel="Keep unlinked"
            unlinkedDetail={"Only " + (isIncome ? "income" : "spending") + " reports change."}
            loading={accountsLoading}
            error={accountsError}
            onRetry={onRetryAccounts}
            offline={offline}
            disabled={locked || isReportTransfer}
            readOnly={readOnly}
            fieldError={validationErrors.accountId}
            hint={isReportTransfer ? "Disabled for report-only transfers." : datePrecision === "month" ? "Choose an exact payment date before linking to an account." : undefined}
            onCreateAccount={onCreateAccount}
            onChange={accountId => onChangeField?.("accountId", accountId)}
          />

          <TextAreaField
            label="Notes (optional)"
            maxLength={255}
            rows={2}
            value={draft.notes ?? ""}
            disabled={locked}
            error={validationErrors.notes}
            onChange={event => onChangeField?.("notes", event.target.value)}
          />
        </div>

        <div className="wt-tx-preview-slot">
          <BalancePreviewCard {...effectivePreview} offline={offline} />
          {draft.accountId && onKeepUnlinked && !readOnly && !isReportTransfer && (
            <Button variant="text" icon="unlink" disabled={locked} onClick={onKeepUnlinked}>
              Keep unlinked instead
            </Button>
          )}
        </div>
      </div>

      {validationErrors.form && (
        <StateNotice tone="error" title="Check your entry" message={validationErrors.form} />
      )}

      {status === "error" && (
        <StateNotice
          tone="error"
          title="Could not save this entry"
          message={statusMessage || "Your draft has been preserved. Check your connection and try again."}
          actionLabel={onRetry ? "Retry save" : undefined}
          onAction={onRetry}
          disabled={isPending || offline}
        />
      )}

      {status === "success" && (
        <StateNotice
          tone="success"
          title={editing ? "Changes saved" : "Entry saved"}
          message={statusMessage || "Your record and reports are up to date."}
        />
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmType="submit"
        confirmLabel={editing ? "Save changes" : isIncome ? "Save income" : "Save expense"}
        pendingLabel="Saving…"
        pending={isPending}
        disabled={disabled}
        offline={offline}
        readOnly={readOnly}
      />
    </form>
  );
}

export default TransactionEntryForm;
