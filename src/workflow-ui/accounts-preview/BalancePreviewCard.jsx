import { useId } from "react";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue } from "../shared/MoneyValue";
import "./account-selector.css";

// Presentation only: all balances and projected totals must be computed and formatted by Core.
export function BalancePreviewCard({
  mode = "unlinked",
  title = "Balance preview",
  accountLabel = "",
  accountMeta = "",
  currency = "",
  currentBalanceLabel = "",
  amountLabel = "",
  amountDescription = "Transaction amount",
  amountTone = "neutral",
  projectedBalanceLabel = "",
  projectedTone = "neutral",
  insufficientBalance = false,
  insufficientMessage = "This entry would leave the account with a negative balance.",
  conflictMessage = "",
  warnings = [],
  unlinkedExplanation = "Only your report totals change. No account balance will be updated.",
  note = "",
  loading = false,
  error = "",
  onRetry,
  offline = false,
}) {
  const headingId = useId();
  const hasError = Boolean(error || conflictMessage);
  const hasWarning = !hasError && (insufficientBalance || warnings.length > 0);

  if (loading) {
    return (
      <section className="wt-bal-preview" aria-labelledby={headingId}>
        <div className="wt-bal-preview-head"><h3 id={headingId}>{title}</h3></div>
        <LoadingSkeleton label="Calculating balance preview" rows={3} />
      </section>
    );
  }

  if (error) {
    return (
      <section className="wt-bal-preview" aria-labelledby={headingId} data-error="true">
        <div className="wt-bal-preview-head"><h3 id={headingId}>{title}</h3></div>
        <StateNotice
          tone="error"
          title="Balance preview unavailable"
          message={error}
          actionLabel={onRetry ? "Retry" : undefined}
          onAction={onRetry}
        />
      </section>
    );
  }

  if (mode === "unlinked") {
    return (
      <section className="wt-bal-preview" aria-labelledby={headingId} data-mode="unlinked">
        <div className="wt-bal-preview-head">
          <h3 id={headingId}>{title}</h3>
          <StatusPill label="Unlinked" icon="unlink" tone="neutral" />
        </div>
        <p className="wt-caption" role="status">{unlinkedExplanation}</p>
        {amountLabel && (
          <dl className="wt-bal-preview-rows">
            <div>
              <dt>{amountDescription}{currency ? " (" + currency + ")" : ""}</dt>
              <dd><MoneyValue value={amountLabel} tone={amountTone} /></dd>
            </div>
          </dl>
        )}
        {offline && (
          <StateNotice tone="offline" title="Offline" message="Preview only. Connect to confirm changes." />
        )}
      </section>
    );
  }

  if (mode === "unavailable") {
    return (
      <section className="wt-bal-preview" aria-labelledby={headingId} data-mode="unavailable">
        <div className="wt-bal-preview-head">
          <h3 id={headingId}>{title}</h3>
          <StatusPill label="Unavailable" icon="warning" tone="warning" />
        </div>
        <p className="wt-caption" role="status">
          {note || "Enter a valid amount and select an active account to preview the balance impact."}
        </p>
      </section>
    );
  }

  const badge = conflictMessage
    ? { label: "Conflict", icon: "error", tone: "error" }
    : insufficientBalance
      ? { label: "Negative balance", icon: "warning", tone: "warning" }
      : { label: "Linked preview", icon: "link", tone: "info" };

  return (
    <section
      className="wt-bal-preview"
      aria-labelledby={headingId}
      data-mode={mode}
      data-warning={hasWarning || undefined}
      data-error={hasError || undefined}
    >
      <div className="wt-bal-preview-head">
        <div className="wt-wf-heading-block">
          <h3 id={headingId}>{title}</h3>
          {accountLabel && (
            <span className="wt-caption">
              <strong>{accountLabel}</strong>{accountMeta ? " · " + accountMeta : ""}
            </span>
          )}
        </div>
        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />
      </div>

      <dl className="wt-bal-preview-rows" aria-live="polite">
        <div>
          <dt>Current balance{currency ? " (" + currency + ")" : ""}</dt>
          <dd><MoneyValue value={currentBalanceLabel} wrap /></dd>
        </div>
        <div>
          <dt>{amountDescription}{currency ? " (" + currency + ")" : ""}</dt>
          <dd><MoneyValue value={amountLabel} tone={amountTone} wrap /></dd>
        </div>
      </dl>

      <div className="wt-bal-preview-result" aria-live="polite">
        <span>Balance after posting</span>
        <strong><MoneyValue value={projectedBalanceLabel} tone={projectedTone} wrap /></strong>
      </div>

      {conflictMessage && (
        <StateNotice tone="error" title="Conflict detected" message={conflictMessage} />
      )}
      {insufficientBalance && (
        <StateNotice tone="warning" title="Balance warning" message={insufficientMessage} />
      )}
      {warnings.map((warning, index) => (
        <StateNotice key={warning.id || index} tone={warning.tone || "warning"} message={warning.message} />
      ))}
      {offline && (
        <StateNotice tone="offline" title="Offline" message="Preview uses last synced values." />
      )}
      {note && <span className="wt-caption">{note}</span>}
    </section>
  );
}

export default BalancePreviewCard;
