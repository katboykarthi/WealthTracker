import { useId } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-review.css";

// Controlled dividend receipts inspection matching docs/UI_CONTRACTS.md#phase-3-portfolio-review.
// Receipts remain eligible after sale; duplicate or missing identities cannot establish a link.
export function DividendReceiptsPanel({
  holdingName = "",
  listing = "",
  currency = "",
  totalLabel = "",
  receipts = [],
  closedPosition = false,
  identityBlocked = false,
  identityMessage = "",
  state = "ready",
  errorMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onRecordDividend,
  onInspectReceipt,
  onRetry,
  onClose,
}) {
  const headingId = useId();
  const rows = Array.isArray(receipts) ? receipts.filter(Boolean) : [];
  const hasRows = rows.length > 0;
  const canRecord = Boolean(onRecordDividend) && state === "ready" && !readOnly && !disabled && !offline && !identityBlocked;
  const idCounts = rows.reduce((counts, row) => {
    const key = String(row.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  return (
    <section className="wt-pr-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <div className="wt-wf-title-row">
            <h3 id={headingId}>{holdingName ? "Dividends · " + holdingName : "Dividend receipts"}</h3>
            {listing && <StatusPill label={listing} tone="neutral" />}
            {closedPosition && <StatusPill label="Closed position" icon="history" tone="info" />}
          </div>
          <span className="wt-caption">
            {[
              currency,
              closedPosition
                ? "Eligible dated receipts remain inspectable after sale"
                : "Linked dated receipts reuse performance eligibility checks",
            ].filter(Boolean).join(" · ")}
          </span>
        </div>
        {onRecordDividend && !readOnly && (
          <Button
            variant="tonal"
            icon="income"
            disabled={!canRecord}
            onClick={onRecordDividend}
          >
            Record dividend
          </Button>
        )}
      </div>

      {identityBlocked && (
        <StateNotice
          tone="warning"
          icon="warning"
          title="Holding identity needs attention"
          message={
            identityMessage
            || "Duplicate or missing identities cannot establish a dividend link. Resolve the holding identity before recording new receipts."
          }
        />
      )}

      <StateView
        state={state}
        loadingLabel="Loading dividend receipts…"
        errorTitle="Dividend receipts unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
      >
        {(hasRows || totalLabel) && (
          <div className="wt-pr-card" role="region" aria-label="Dividend receipt summary">
            <div className="wt-pr-metrics">
              <div className="wt-pr-metric">
                <span className="wt-caption">Linked receipts</span>
                <strong>{rows.length}</strong>
              </div>
              {totalLabel && (
                <div className="wt-pr-metric">
                  <span className="wt-caption">
                    {currency ? "Eligible total (" + currency + ")" : "Eligible total"}
                  </span>
                  <strong><MoneyValue value={totalLabel} wrap /></strong>
                </div>
              )}
            </div>
          </div>
        )}

        {!hasRows ? (
          <StateNotice
            tone="neutral"
            icon="receipt"
            title="No linked dividend receipts"
            message="Record a dividend from this holding to inspect eligible dated receipts here without double counting."
          />
        ) : (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Linked dividend receipt list">
            {rows.map((row, index) => {
              const rawKey = String(row.id ?? "");
              const rowKey = idCounts.get(rawKey) > 1 || !rawKey
                ? `${rawKey || "receipt"}-${index}`
                : rawKey;
              const ineligible = row.eligible === false;
              const meta = [row.date, row.accountLabel, row.sourceLabel].filter(Boolean).join(" · ");
              return (
                <li key={rowKey}>
                  <div className="wt-pr-row" data-ineligible={ineligible || undefined}>
                    <div className="wt-pr-row-main">
                      <div className="wt-wf-title-row">
                        <strong>{row.label || "Dividend receipt"}</strong>
                        {row.statusLabel && (
                          <StatusPill
                            label={row.statusLabel}
                            icon={ineligible ? "warning" : "checkCircle"}
                            tone={ineligible ? "warning" : "success"}
                          />
                        )}
                      </div>
                      {meta && <span className="wt-caption">{meta}</span>}
                      {row.notes && <span className="wt-caption">{row.notes}</span>}
                    </div>
                    <div className="wt-pr-row-end">
                      <strong className="wt-pr-row-amount">
                        <MoneyValue value={row.amountLabel} wrap />
                      </strong>
                      {onInspectReceipt && row.id !== undefined && row.id !== null && row.id !== "" && (
                        <Button
                          variant="text"
                          aria-label={["Inspect receipt", row.label || "Dividend receipt", row.date, row.amountLabel].filter(Boolean).join(" ")}
                          disabled={disabled}
                          onClick={() => onInspectReceipt(row.id)}
                        >
                          Inspect
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </StateView>

      {onClose && (
        <div className="wt-wf-actions">
          <Button variant="text" onClick={onClose}>Close</Button>
        </div>
      )}
    </section>
  );
}

export default DividendReceiptsPanel;
