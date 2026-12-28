import { useId } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./specialist-assets.css";

const BASIS_META = {
  valued: { label: "Valued", icon: "checkCircle", tone: "success" },
  manual: { label: "Manual basis", icon: "edit", tone: "info" },
  incomplete: { label: "Incomplete", icon: "warning", tone: "warning" },
};

// Presentation only: unit conversions, purity pricing and valuation totals belong to Core.
// Matches docs/UI_CONTRACTS.md#screen-contracts row 19 (Metals and property).
export function ValuationBasisPanel({
  items = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onEditItem,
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
          <h2 id={headingId}>Metals &amp; property valuation basis</h2>
          <span className="wt-caption">
            Weight, purity, units and valuation dates remain explicit. Different units never silently share a quote.
          </span>
        </div>
      </div>

      <StateView
        state={state === "ready" && safeItems.length === 0 ? "empty" : state}
        loadingLabel="Loading valuation details…"
        errorTitle="Valuation details unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="metal"
        emptyTitle="No metal or property holdings"
        emptyMessage="Add physical metal, digital gold or property entries to review units, purity and valuation dates."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Metals and property valuation basis list">
          {safeItems.map((item, idx) => {
            const rawKey = String(item.id ?? "");
            const rowKey = idCounts.get(rawKey) > 1 || !rawKey
              ? `dup-${idx}-${rawKey || "vb"}`
              : rawKey;
            const hasId = item.id !== undefined && item.id !== null && item.id !== "";
            const meta = BASIS_META[item.basisState] || BASIS_META.incomplete;
            const isIncomplete = meta === BASIS_META.incomplete;
            const hasQty = item.quantityLabel !== undefined && item.quantityLabel !== null && String(item.quantityLabel).trim() !== "";
            const cleanName = String(item.name ?? "").trim();
            const dupName = cleanName && nameCounts.get(cleanName) > 1;
            const a11yTarget = [
              cleanName || (hasId ? "Asset " + String(item.id) : "Asset"),
              dupName && (item.kindLabel || item.asOf || (hasId ? String(item.id) : "")),
            ].filter(Boolean).join(" ");
            const detailLine = [
              item.currency,
              hasQty && item.unit
                ? String(item.quantityLabel) + " " + item.unit
                : (hasQty ? String(item.quantityLabel) : item.unit),
              item.purityLabel && "Purity: " + item.purityLabel,
              item.asOf ? "Valued " + item.asOf : "Date missing",
            ].filter(Boolean).join(" · ");

            return (
              <li key={rowKey}>
                <article className="wt-sp-card" data-incomplete={isIncomplete || undefined}>
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <div className="wt-wf-title-row">
                        <strong>{cleanName || "Unnamed asset"}</strong>
                        {item.kindLabel && <StatusPill label={item.kindLabel} tone="neutral" />}
                        <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                      </div>
                      <span className="wt-caption">{detailLine}</span>
                    </div>
                  </div>

                  <div className="wt-sp-metrics">
                    <div className="wt-sp-metric">
                      <span className="wt-caption">Purchase cost</span>
                      <strong><MoneyValue value={item.costLabel} wrap /></strong>
                    </div>
                    <div className="wt-sp-metric">
                      <span className="wt-caption">Recorded value</span>
                      <strong><MoneyValue value={item.valueLabel} wrap /></strong>
                    </div>
                  </div>

                  {item.warning && (
                    <StateNotice tone="warning" icon="warning" message={item.warning} />
                  )}

                  {onEditItem && hasId && !readOnly && (
                    <div className="wt-wf-actions">
                      <Button
                        variant="tonal"
                        icon="edit"
                        aria-label={"Edit valuation for " + a11yTarget}
                        disabled={locked}
                        onClick={() => onEditItem(item.id)}
                      >
                        Edit valuation
                      </Button>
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

export default ValuationBasisPanel;
