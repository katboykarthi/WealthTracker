import { useId, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-p1.css";

const SOURCE_META = {
  market: { label: "Market quote", icon: "timeline", tone: "info" },
  manual: { label: "Manual price", icon: "edit", tone: "tertiary" },
  estimated: { label: "Estimated", icon: "info", tone: "secondary" },
  stale: { label: "Stale quote", icon: "history", tone: "warning" },
  unpriced: { label: "Unpriced", icon: "warning", tone: "error" },
};

// Presentation only: grouping aggregates and valuation freshness are supplied by Core; source lots stay traceable.
export function HoldingsGroupPanel({
  groups = [],
  currency = "INR",
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onLogDividend,
  onInspectLot,
}) {
  const instanceId = useId();
  const [expanded, setExpanded] = useState({});
  const locked = disabled || readOnly;

  function toggle(key) {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <section className="wt-wf-surface wt-pf-panel" aria-label="Grouped holdings">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Holdings by symbol ({currency})</h2>
          <span className="wt-caption">
            Expand any holding to inspect individual source lots, cost basis and valuation source.
          </span>
        </div>
      </div>

      <StateView
        state={state === "ready" && groups.length === 0 ? "empty" : state}
        loadingLabel="Loading holdings…"
        errorTitle="Holdings unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="timeline"
        emptyTitle="No holdings yet"
        emptyMessage="Add an investment or import a broker report to inspect valuations and lots."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Grouped holding positions">
          {groups.map(group => {
            const lots = Array.isArray(group.lots) ? group.lots : [];
            const isOpen = Boolean(expanded[group.id]);
            const sourceMeta = SOURCE_META[group.valuationSource] || SOURCE_META.unpriced;
            const lotListId = instanceId + "-lots-" + group.id;
            return (
              <li key={group.id}>
                <article className="wt-pf-group-card">
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <div className="wt-wf-title-row">
                        <strong>{group.name}</strong>
                        {group.listing && <StatusPill label={group.listing} tone="neutral" />}
                        <StatusPill label={sourceMeta.label} icon={sourceMeta.icon} tone={sourceMeta.tone} />
                      </div>
                      <span className="wt-caption">
                        {[
                          group.quantityLabel,
                          lots.length + (lots.length === 1 ? " lot" : " lots"),
                          group.quotedAt && "As of " + group.quotedAt,
                        ].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <div className="wt-wf-text-end">
                      <strong><MoneyValue value={group.valueLabel} wrap /></strong>
                      {group.gainLabel && (
                        <div className="wt-caption">
                          Gain: <MoneyValue value={group.gainLabel} tone={group.gainTone} wrap />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="wt-wf-actions">
                    {onLogDividend && group.canLogDividend && !readOnly && (
                      <Button variant="tonal" icon="income" aria-label={"Log dividend for " + group.name} disabled={locked || offline} onClick={() => onLogDividend(group.id)}>
                        Log dividend
                      </Button>
                    )}
                    <Button
                      variant="text"
                      icon={isOpen ? "expand" : "arrowForward"}
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? lotListId : undefined}
                      onClick={() => toggle(group.id)}
                    >
                      {isOpen ? "Hide lots" : lots.length === 1 ? "Show 1 lot" : "Show " + lots.length + " lots"}
                    </Button>
                  </div>

                  {isOpen && (
                    <ul id={lotListId} className="wt-pf-lot-list" aria-label={"Source lots for " + group.name}>
                      {lots.map(lot => {
                        const lotSource = SOURCE_META[lot.valuationSource] || sourceMeta;
                        return (
                          <li key={lot.lotId} className="wt-pf-lot-row">
                            <div className="wt-wf-heading-block">
                              <strong>{lot.label || lot.lotId}</strong>
                              <span className="wt-caption">
                                {[lot.date, lot.accountName, lot.quantityLabel, lot.costLabel && "Cost " + lot.costLabel, lotSource.label].filter(Boolean).join(" · ")}
                              </span>
                            </div>
                            <div className="wt-wf-actions">
                              <MoneyValue value={lot.valueLabel} wrap />
                              {onInspectLot && (
                                <Button variant="text" aria-label={"Inspect " + (lot.label || lot.lotId)} disabled={disabled} onClick={() => onInspectLot(lot.lotId)}>Inspect</Button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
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

export default HoldingsGroupPanel;
