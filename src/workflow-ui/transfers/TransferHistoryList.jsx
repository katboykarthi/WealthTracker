import { useState } from "react";
import Icon from "../../design-system/Icon";
import { Button } from "../../design-system/components/Controls";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import "./transfers.css";

const PAGE_SIZE = 25;

const STATUS_META = {
  pending: { label: "Pending", icon: "pending", tone: "info" },
  completed: { label: "Completed", icon: "checkCircle", tone: "success" },
  reversed: { label: "Reversed", icon: "undo", tone: "neutral" },
  invalid: { label: "Invalid", icon: "error", tone: "error" },
};

// Presentation only: transfer pairing, reversal eligibility and history ordering belong to Core.
export function TransferHistoryList({
  transfers = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  readOnly = false,
  disabled = false,
  onCorrectTransfer,
  onReverseTransfer,
  onCreateTransfer,
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const resolvedState = state === "ready" && transfers.length === 0 ? "empty" : state;
  const visibleTransfers = transfers.slice(0, visibleCount);
  const remaining = transfers.length - visibleTransfers.length;

  return (
    <section className="wt-wf-surface wt-xfer" aria-label="Transfer history">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Transfer history</h2>
          <span className="wt-caption">Each transfer shows the amount sent and the amount received. Both are excluded from income and spending.</span>
        </div>
        {onCreateTransfer && !readOnly && (
          <Button variant="tonal" icon="add" disabled={disabled || offline} onClick={onCreateTransfer}>
            New transfer
          </Button>
        )}
      </div>

      <StateView
        state={resolvedState}
        loadingLabel="Loading transfer history…"
        errorTitle="Transfer history unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="compare"
        emptyTitle="No transfers recorded"
        emptyMessage="Move money between two active accounts to see paired debit and credit entries here."
        emptyActionLabel={!readOnly && onCreateTransfer ? "New transfer" : undefined}
        onEmptyAction={!readOnly && !disabled && !offline ? onCreateTransfer : undefined}
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Recorded transfers">
          {visibleTransfers.map(item => {
            const meta = STATUS_META[item.status] || STATUS_META.invalid;
            const locked = disabled || offline || readOnly;
            return (
              <li key={item.id}>
                <article className="wt-xfer-item" data-status={item.status}>
                  <div className="wt-xfer-item-head">
                    <div className="wt-xfer-flow">
                      <span>{item.fromAccountName}</span>
                      <Icon name="arrowForward" size={16} />
                      <span>{item.toAccountName}</span>
                    </div>
                    <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                  </div>

                  <div className="wt-xfer-legs">
                    <div className="wt-xfer-leg">
                      <span>Debited {item.debitDate ? "· " + item.debitDate : ""}</span>
                      <strong><MoneyValue value={item.debitAmountLabel} tone="error" wrap /></strong>
                    </div>
                    <div className="wt-xfer-leg">
                      <span>Credited {item.creditDate ? "· " + item.creditDate : ""}</span>
                      <strong><MoneyValue value={item.creditAmountLabel} tone="success" wrap /></strong>
                    </div>
                  </div>

                  {(item.fxLabel || item.note) && (
                    <span className="wt-caption">{[item.fxLabel, item.note].filter(Boolean).join(" · ")}</span>
                  )}
                  {item.errorMessage && <StateNotice tone="error" message={item.errorMessage} />}

                  {!readOnly && item.status !== "reversed" && (onCorrectTransfer || onReverseTransfer) && (
                    <div className="wt-wf-actions">
                      {onCorrectTransfer && item.canCorrect !== false && (
                        <Button variant="text" icon="edit" disabled={locked} onClick={() => onCorrectTransfer(item.id)}>
                          Correct
                        </Button>
                      )}
                      {onReverseTransfer && item.canReverse !== false && (
                        <Button variant="text" icon="undo" disabled={locked} onClick={() => onReverseTransfer(item.id)}>
                          Reverse
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
        {remaining > 0 && (
          <div className="wt-wf-actions">
            <Button variant="tonal" onClick={() => setVisibleCount(count => count + PAGE_SIZE)}>
              Show more ({remaining} remaining)
            </Button>
          </div>
        )}
      </StateView>
    </section>
  );
}

export default TransferHistoryList;
