import { useId } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./specialist-assets.css";

const VALUATION_META = {
  confirmed: { label: "Confirmed", icon: "checkCircle", tone: "success" },
  estimated: { label: "Manual estimate", icon: "info", tone: "info" },
  unknown: { label: "Value unknown", icon: "warning", tone: "warning" },
};

// Presentation only: contributions/premiums and current valuation come preformatted from Core.
// Matches docs/UI_CONTRACTS.md#screen-contracts row 18 (Long-term products).
export function LongTermSavingsCard({
  items = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onUpdateValuation,
  onInspect,
}) {
  const headingId = useId();
  const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
  const locked = disabled || offline || readOnly || state !== "ready";
  const idCounts = safeItems.reduce((counts, item) => {
    const key = String(item.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  const nameCounts = safeItems.reduce((counts, item) => {
    const key = String(item.name ?? "").trim();
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  return (
    <section className="wt-wf-surface wt-sp-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Long-term savings &amp; policies</h2>
          <span className="wt-caption">
            Contributions or premiums paid stay separate from current valuation and are dated independently.
          </span>
        </div>
      </div>

      <StateView
        state={state === "ready" && safeItems.length === 0 ? "empty" : state}
        loadingLabel="Loading long-term savings…"
        errorTitle="Long-term savings unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="savings"
        emptyTitle="No long-term products yet"
        emptyMessage="Add EPF, PPF, NPS, retirement or policy entries to track contributions alongside dated valuations."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Long-term savings entries">
          {safeItems.map((item, idx) => {
            const rawKey = String(item.id ?? "");
            const rowKey = idCounts.get(rawKey) > 1 || !rawKey
              ? `dup-${idx}-${rawKey || "lt"}`
              : rawKey;
            const hasId = item.id !== undefined && item.id !== null && item.id !== "";
            const meta = VALUATION_META[item.valuationStatus] || VALUATION_META.unknown;
            const isUnknown = meta === VALUATION_META.unknown;
            const explicitUnknown = item.valuationStatus === "unknown";
            const cleanName = String(item.name ?? "").trim();
            const dupName = cleanName && nameCounts.get(cleanName) > 1;
            const a11yTarget = [
              cleanName || (hasId ? "Entry " + String(item.id) : "Entry"),
              dupName && (item.productType || item.asOf || (hasId ? String(item.id) : "")),
            ].filter(Boolean).join(" ");

            return (
              <li key={rowKey}>
                <article className="wt-sp-card" data-incomplete={isUnknown || undefined}>
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <div className="wt-wf-title-row">
                        <strong>{cleanName || "Unnamed product"}</strong>
                        {item.productType && <StatusPill label={item.productType} tone="neutral" />}
                        <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                      </div>
                      <span className="wt-caption">
                        {[
                          item.currency,
                          item.asOf ? "Valued as of " + item.asOf : "No valuation date recorded",
                        ].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  </div>

                  <div className="wt-sp-metrics">
                    <div className="wt-sp-metric">
                      <span className="wt-caption">Paid / contributed</span>
                      <strong><MoneyValue value={item.paidLabel} wrap /></strong>
                    </div>
                    <div className="wt-sp-metric">
                      <span className="wt-caption">Current value</span>
                      <strong><MoneyValue value={explicitUnknown ? "" : item.valueLabel} wrap /></strong>
                    </div>
                  </div>

                  {item.note && (
                    <StateNotice tone={isUnknown ? "warning" : "info"} icon="info" message={item.note} />
                  )}

                  {((onInspect && hasId) || (onUpdateValuation && hasId && !readOnly)) && (
                    <div className="wt-wf-actions">
                      {onInspect && hasId && (
                        <Button
                          variant="text"
                          aria-label={"Inspect " + a11yTarget}
                          disabled={disabled}
                          onClick={() => onInspect(item.id)}
                        >
                          Inspect
                        </Button>
                      )}
                      {onUpdateValuation && hasId && !readOnly && (
                        <Button
                          variant="tonal"
                          icon="edit"
                          aria-label={"Update value for " + a11yTarget}
                          disabled={locked}
                          onClick={() => onUpdateValuation(item.id)}
                        >
                          Update value
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </StateView>
    </section>
  );
}

export default LongTermSavingsCard;
