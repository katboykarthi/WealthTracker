import { useId, useRef } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./debt-history-goals.css";

// Controlled review section intended to mount inside a Core-owned modal.
// Never auto-selects a candidate, computes splits, or writes expenses/principal.
export function LoanExpenseReview({
  loanName = "",
  paymentDate = "",
  principalLabel = "",
  interestLabel = "",
  feeLabel = "",
  totalLabel = "",
  candidates = [],
  selectedId = "",
  status = "idle",
  statusMessage = "",
  offline = false,
  readOnly = false,
  onSelect,
  onConfirm,
  onCancel,
}) {
  const headingId = useId();
  const groupName = useId();
  const listRef = useRef(null);
  const isPending = status === "pending";
  const isStale = status === "stale";
  const isError = status === "error";
  const selectionLocked = isPending || isStale || offline || readOnly;
  const rows = Array.isArray(candidates) ? candidates.filter(Boolean) : [];
  const selectedRow = selectedId ? rows.find(row => row.id === selectedId) : null;
  const hasEligibleSelection = Boolean(selectedRow && !selectedRow.disabled);
  const canConfirm = hasEligibleSelection && !isPending && !isStale && !offline && !readOnly;
  const idCounts = rows.reduce((counts, row) => {
    const key = String(row.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());
  const norm = value => String(value ?? "").trim();

  const badge = isPending
    ? { label: "Linking…", icon: "sync", tone: "info" }
    : isStale
      ? { label: "Stale review", icon: "warning", tone: "warning" }
      : isError
        ? { label: "Review error", icon: "error", tone: "error" }
        : readOnly
          ? { label: "Read-only", icon: "lock", tone: "neutral" }
          : { label: "Link existing", icon: "link", tone: "info" };

  return (
    <section
      className="wt-dhg-panel"
      aria-labelledby={headingId}
      aria-busy={isPending || undefined}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h3 id={headingId}>{loanName || "Loan payment"}</h3>
          {paymentDate && <span className="wt-caption">Payment date: {paymentDate}</span>}
        </div>
        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} live={isPending} />
      </div>

      <div className="wt-dhg-card" role="region" aria-label="Payment split summary">
        <div className="wt-dhg-split">
          <div className="wt-dhg-metric">
            <span className="wt-caption">Principal</span>
            <strong><MoneyValue value={principalLabel} wrap /></strong>
          </div>
          <div className="wt-dhg-metric">
            <span className="wt-caption">Interest</span>
            <strong><MoneyValue value={interestLabel} wrap /></strong>
          </div>
          <div className="wt-dhg-metric">
            <span className="wt-caption">Fees</span>
            <strong><MoneyValue value={feeLabel} wrap /></strong>
          </div>
          <div className="wt-dhg-metric">
            <span className="wt-caption">Total payment</span>
            <strong><MoneyValue value={totalLabel} wrap /></strong>
          </div>
        </div>
        <span className="wt-caption">
          Linking an existing expense connects this payment without creating a second expense or changing principal again.
        </span>
      </div>

      {offline && (
        <StateNotice
          tone="offline"
          title="You are offline"
          message="Your selection stays visible here. Reconnect before confirming this match."
        />
      )}
      {readOnly && (
        <StateNotice
          tone="neutral"
          icon="lock"
          title="Read-only review"
          message="You can inspect candidates, but linking is disabled in this view."
        />
      )}
      {isStale && (
        <StateNotice
          tone="warning"
          icon="warning"
          title="Records changed"
          message={statusMessage || "Close this review and reopen it to inspect the latest expense candidates."}
        />
      )}
      {isError && (
        <StateNotice
          tone="error"
          title="Could not link expense"
          message={statusMessage || "No changes were saved. Review your selection and try again."}
        />
      )}

      {rows.length === 0 ? (
        <StateNotice
          tone="neutral"
          icon="search"
          title="No matching expenses found"
          message="Record or import the expense first, then return here to match this loan payment."
        />
      ) : (
        <fieldset className="wt-ler-fieldset" disabled={selectionLocked}>
          <legend className="wt-ler-legend">Choose one existing expense to link</legend>
          <div className="wt-ler-list" ref={listRef}>
            {rows.map((row, index) => {
              const rowDisabled = selectionLocked || Boolean(row.disabled);
              const isSelected = Boolean(selectedId && row.id === selectedId);
              const inputId = `${groupName}-opt-${index}`;
              const rawKey = String(row.id ?? "");
              const rowKey = idCounts.get(rawKey) > 1 || !rawKey ? `${rawKey || "candidate"}-${index}` : rawKey;
              const duplicateLookalike = rows.some(
                (other, otherIndex) => otherIndex !== index
                  && norm(other.name) === norm(row.name)
                  && norm(other.date) === norm(row.date)
                  && norm(other.amountLabel) === norm(row.amountLabel)
                  && norm(other.accountLabel) === norm(row.accountLabel)
                  && norm(other.reference) === norm(row.reference)
              );
              const metaText = [
                row.date,
                row.accountLabel,
                row.reference && "Ref " + row.reference,
                duplicateLookalike && row.id && "ID " + row.id,
              ].filter(Boolean).join(" · ");
              return (
                <div
                  key={rowKey}
                  className="wt-ler-option"
                  data-selected={isSelected || undefined}
                  data-disabled={rowDisabled || undefined}
                >
                  <input
                    id={inputId}
                    type="radio"
                    className="wt-ler-radio"
                    name={groupName}
                    value={row.id}
                    checked={isSelected}
                    disabled={rowDisabled}
                    onChange={() => {
                      if (!rowDisabled) onSelect?.(row.id);
                    }}
                  />
                  <label htmlFor={inputId} className="wt-ler-body">
                    <span className="wt-ler-main">
                      <span className="wt-ler-title-line">
                        <strong>{row.name || "Unnamed expense"}</strong>
                        {row.disabled && (
                          <StatusPill label="Unavailable" icon="lock" tone="neutral" />
                        )}
                      </span>
                      {metaText && <span className="wt-caption">{metaText}</span>}
                      {row.reason && <span className="wt-caption">{row.reason}</span>}
                    </span>
                    <strong className="wt-ler-amount">
                      <MoneyValue value={row.amountLabel} wrap />
                    </strong>
                  </label>
                </div>
              );
            })}
          </div>
          {Boolean(selectedId) && !selectionLocked && onSelect && (
            <div className="wt-wf-actions">
              <Button
                variant="text"
                onClick={() => {
                  const firstEnabled = listRef.current?.querySelector('input[type="radio"]:not(:disabled)');
                  if (firstEnabled) firstEnabled.focus();
                  onSelect("");
                }}
              >
                Clear selection
              </Button>
            </div>
          )}
        </fieldset>
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmLabel="Link selected expense"
        pendingLabel="Linking…"
        confirmIcon="link"
        pending={isPending}
        disabled={!canConfirm}
        offline={offline}
        readOnly={readOnly}
        onConfirm={onConfirm}
      />
    </section>
  );
}

export default LoanExpenseReview;
