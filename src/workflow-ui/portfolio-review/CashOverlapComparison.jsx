import { useId } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-review.css";

// Read-only presentation matching docs/UI_CONTRACTS.md#phase-3-portfolio-review.
// Never infers ownership, converts currencies, writes records or renders inclusion switches.
export function CashOverlapComparison({
  accountName = "",
  currency = "",
  ledgerBalanceLabel = "",
  comparison,
  state = "ready",
  errorMessage = "",
  unsupportedReason = "",
  offline = false,
  onRetry,
  onClose,
}) {
  const headingId = useId();
  const safeComparison = comparison && typeof comparison === "object" ? comparison : null;
  const isUnsupported = !safeComparison;
  const assets = safeComparison && Array.isArray(safeComparison.assets)
    ? safeComparison.assets.filter(Boolean)
    : [];
  const hasAssets = assets.length > 0;
  const requiresReview = Boolean(
    safeComparison && (safeComparison.requiresReview || !safeComparison.differenceLabel)
  );
  const idCounts = assets.reduce((counts, asset) => {
    const key = String(asset.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  const badge = isUnsupported
    ? { label: "Unsupported", icon: "warning", tone: "warning" }
    : hasAssets && requiresReview
      ? { label: "Review needed", icon: "warning", tone: "warning" }
      : { label: "Read-only", icon: "lock", tone: "neutral" };

  return (
    <section className="wt-pr-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h3 id={headingId}>
            {accountName ? "Cash overlap check · " + accountName : "Cash overlap check"}
          </h3>
          <span className="wt-caption">
            {[currency, "No writes, currency conversion or automatic mapping"].filter(Boolean).join(" · ")}
          </span>
        </div>
        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />
      </div>

      <StateView
        state={state}
        loadingLabel="Loading cash comparison…"
        errorTitle="Cash comparison unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
      >
        <div className="wt-pr-card" role="region" aria-label="Cash comparison summary">
          <div className="wt-pr-metrics">
            <div className="wt-pr-metric">
              <span className="wt-caption">
                {currency ? "Ledger balance (" + currency + ")" : "Ledger balance"}
              </span>
              <strong><MoneyValue value={ledgerBalanceLabel} wrap /></strong>
            </div>
            {!isUnsupported && safeComparison && (
              <>
                <div className="wt-pr-metric">
                  <span className="wt-caption">Same-currency cash assets</span>
                  <strong>
                    <MoneyValue value={hasAssets ? safeComparison.assetsTotalLabel : "None"} wrap />
                  </strong>
                </div>
                {hasAssets && (
                  <div className="wt-pr-metric">
                    <span className="wt-caption">Difference</span>
                    <strong>
                      <MoneyValue
                        value={requiresReview ? "Needs review" : safeComparison.differenceLabel}
                        tone={requiresReview ? "warning" : undefined}
                        wrap
                      />
                    </strong>
                  </div>
                )}
              </>
            )}
          </div>
          <span className="wt-caption">
            Matching amounts or labels never establish ownership or combine balances into net worth. Inclusion controls stay disabled until an explicit mapping policy is agreed.
          </span>
        </div>

        {isUnsupported ? (
          <StateNotice
            tone="warning"
            icon="warning"
            title="Comparison unsupported"
            message={
              unsupportedReason
              || "Cash comparison is only available for active accounts in two-decimal currencies compatible with hundredth-precision holdings."
            }
          />
        ) : !hasAssets ? (
          <StateNotice
            tone="neutral"
            icon="info"
            title="No same-currency cash assets"
            message="No cash holdings in this currency were found to compare against this ledger account."
          />
        ) : (
          <>
            {requiresReview && (
              <StateNotice
                tone="warning"
                icon="warning"
                title="Difference requires review"
                message="The difference could not be established automatically. Inspect each asset value and currency precision before acting."
              />
            )}
            <ul className="wt-wf-group wt-wf-reset-list" aria-label="Same-currency cash assets">
              {assets.map((asset, index) => {
                const rawKey = String(asset.id ?? "");
                const rowKey = idCounts.get(rawKey) > 1 || !rawKey
                  ? `${rawKey || "cash-asset"}-${index}`
                  : rawKey;
                const meta = [asset.sourceLabel, asset.note].filter(Boolean).join(" · ");
                return (
                  <li key={rowKey}>
                    <div className="wt-pr-row">
                      <div className="wt-pr-row-main">
                        <strong>{asset.name || "Unnamed cash asset"}</strong>
                        {meta && <span className="wt-caption">{meta}</span>}
                      </div>
                      <div className="wt-pr-row-end">
                        <strong className="wt-pr-row-amount">
                          <MoneyValue value={asset.balanceLabel} wrap />
                        </strong>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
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

export default CashOverlapComparison;
