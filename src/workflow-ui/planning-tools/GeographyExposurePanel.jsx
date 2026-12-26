import { useId } from "react";
import { Meter } from "../../design-system/components/Finance";
import { TabList } from "../../design-system/components/Tabs";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./planning-tools.css";

const SCOPE_TABS = [
  { id: "all", label: "All assets" },
  { id: "equity", label: "Equity only" },
];

// Presentation only: region weights, totals and unassigned exposure come precomputed from Core.
export function GeographyExposurePanel({
  scope = "all",
  onChangeScope,
  currency = "INR",
  totalLabel = "",
  unassignedShareLabel = "",
  regions = [],
  note = "",
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
}) {
  const headingId = useId();
  const tabId = useId();
  const panelId = useId();
  const safeRegions = Array.isArray(regions) ? regions.filter(Boolean) : [];
  const hasTabList = Boolean(onChangeScope);
  const currencyTag = currency ? " (" + currency + ")" : "";
  const hasUnknown = safeRegions.some(r => Boolean(r.unknown));
  const idCounts = safeRegions.reduce((counts, region) => {
    const key = String(region.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  return (
    <section className="wt-wf-surface wt-pt-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Geographic exposure{currencyTag}</h2>
          <span className="wt-caption">
            Unknown or unassigned exposure stays visible and is never silently distributed across regions.
          </span>
        </div>
        {unassignedShareLabel && state === "ready" && (
          <StatusPill label={"Unassigned: " + unassignedShareLabel} icon="help" tone="warning" />
        )}
      </div>

      {hasTabList && (
        <TabList
          id={tabId}
          panelId={panelId}
          label="Exposure scope"
          tabs={SCOPE_TABS}
          active={scope}
          onSelect={onChangeScope}
        />
      )}

      <div
        id={panelId}
        className="wt-pt-panel"
        role={hasTabList ? "tabpanel" : undefined}
        aria-labelledby={hasTabList ? tabId + "-" + scope : undefined}
      >
        <StateView
          state={state === "ready" && safeRegions.length === 0 ? "empty" : state}
          loadingLabel="Loading geographic exposure…"
          errorTitle="Exposure breakdown unavailable"
          errorMessage={errorMessage}
          onRetry={onRetry}
          offline={offline}
          emptyIcon="plan"
          emptyTitle="No holdings in this scope"
          emptyMessage="Add holdings or assign regions to inspect geographic exposure."
        >
          {totalLabel && (
            <div className="wt-pt-metric" role="region" aria-label="Exposure total">
              <span className="wt-caption">
                {scope === "equity" ? "Equity total" + currencyTag : "Portfolio total" + currencyTag}
              </span>
              <strong><MoneyValue value={totalLabel} wrap /></strong>
            </div>
          )}

          {hasUnknown && (
            <StateNotice
              tone="warning"
              icon="warning"
              message="Some holdings have no confirmed region. Their value appears under Unknown / unassigned below."
            />
          )}

          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Exposure by region">
            {safeRegions.map((region, idx) => {
              const rawKey = String(region.id ?? "");
              const rowKey = idCounts.get(rawKey) > 1 || !rawKey
                ? `${rawKey || "region"}-${idx}`
                : rawKey;
              const isUnknown = Boolean(region.unknown);
              const label = region.label || (isUnknown ? "Unknown / unassigned" : "Unnamed region");
              const rawPct = region.percent;
              const pct = typeof rawPct === "number"
                ? (Number.isFinite(rawPct) ? rawPct : undefined)
                : (typeof rawPct === "string" && rawPct.trim() !== "" && Number.isFinite(Number(rawPct))
                  ? Number(rawPct)
                  : undefined);
              const meta = [
                region.count !== undefined && region.count !== null
                  ? region.count + (region.count === 1 ? " holding" : " holdings")
                  : "",
                region.percentLabel,
              ].filter(Boolean).join(" · ");

              return (
                <li key={rowKey}>
                  <div className="wt-pt-region" data-unknown={isUnknown || undefined}>
                    <div className="wt-wf-surface-header">
                      <div className="wt-wf-title-row">
                        <strong>{label}</strong>
                        {isUnknown && <StatusPill label="Unassigned" icon="help" tone="warning" />}
                      </div>
                      <strong><MoneyValue value={region.valueLabel} wrap /></strong>
                    </div>
                    <Meter label={label + " share"} percent={pct} />
                    {meta && <span className="wt-caption">{meta}</span>}
                  </div>
                </li>
              );
            })}
          </ul>

          {note && <span className="wt-caption">{note}</span>}
        </StateView>
      </div>
    </section>
  );
}

export default GeographyExposurePanel;
