import { useRef } from "react";
import { Button } from "../../design-system/components/Controls";
import { Meter } from "../../design-system/components/Finance";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./budgets-recurrence.css";

const BUDGET_STATUS_META = {
  credit: { label: "Net credit", icon: "check", tone: "success" },
  within: { label: "Within limit", icon: "checkCircle", tone: "success" },
  near: { label: "Near limit", icon: "warning", tone: "warning" },
  exceeded: { label: "Over limit", icon: "error", tone: "error" },
  unset: { label: "No limit", icon: "info", tone: "neutral" },
  no_spend: { label: "No spending", icon: "check", tone: "info" },
};

// Presentation only: monthly spend, refund netting and budget percentages come precomputed from Core.
export function CategoryBudgetPanel({
  monthLabel = "",
  currency = "INR",
  overall = null,
  categoryBudgets = [],
  drilldown = null,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onEditOverallLimit,
  onEditCategoryLimit,
  onCopyPreviousMonth,
  onOpenDrilldown,
  onCloseDrilldown,
}) {
  const locked = disabled || offline || readOnly;
  const triggerRefs = useRef(new Map());
  const lastDrilldownId = useRef("");
  const drilldownEntries = drilldown && Array.isArray(drilldown.entries) ? drilldown.entries : [];

  return (
    <section className="wt-wf-surface wt-bud-panel" aria-label="Monthly budgets">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Monthly budget{monthLabel ? " · " + monthLabel : ""}</h2>
          <span className="wt-caption">
            Spending totals are net of refunds in {currency}. Transfers and unconfirmed recurring templates are excluded.
          </span>
        </div>
        {!readOnly && (
          <div className="wt-wf-actions">
            {onCopyPreviousMonth && (
              <Button variant="tonal" icon="history" disabled={locked} onClick={onCopyPreviousMonth}>
                Copy last month
              </Button>
            )}
            {onEditOverallLimit && (
              <Button icon="edit" disabled={locked} onClick={onEditOverallLimit}>
                Set overall limit
              </Button>
            )}
          </div>
        )}
      </div>

      <StateView
        state={state}
        loadingLabel="Loading monthly budgets…"
        errorTitle="Budgets unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="plan"
        emptyTitle="No budget limits set"
        emptyMessage="Set an overall monthly limit or copy category limits from a previous month."
      >
        {overall && (
          <div className="wt-bud-overall">
            <div className="wt-wf-surface-header">
              <strong>Overall monthly limit ({currency})</strong>
              <StatusPill
                label={(BUDGET_STATUS_META[overall.status] || BUDGET_STATUS_META.unset).label}
                icon={(BUDGET_STATUS_META[overall.status] || BUDGET_STATUS_META.unset).icon}
                tone={(BUDGET_STATUS_META[overall.status] || BUDGET_STATUS_META.unset).tone}
              />
            </div>
            <div className="wt-bud-metrics">
              <div className="wt-bud-metric">
                <span className="wt-caption">Net spending</span>
                <strong><MoneyValue value={overall.spentLabel} wrap /></strong>
              </div>
              <div className="wt-bud-metric">
                <span className="wt-caption">Limit</span>
                <strong><MoneyValue value={overall.limitLabel} wrap /></strong>
              </div>
              <div className="wt-bud-metric">
                <span className="wt-caption">{overall.status === "exceeded" ? "Over by" : "Remaining"}</span>
                <strong><MoneyValue value={overall.remainingLabel} tone={overall.status === "exceeded" ? "error" : "success"} wrap /></strong>
              </div>
            </div>
            {overall.percent != null && (
              <Meter label="Overall budget used" percent={overall.percent} />
            )}
          </div>
        )}

        {categoryBudgets.length === 0 ? (
          <StateNotice
            tone="neutral"
            icon="category"
            title="No category limits yet"
            message="Uncategorized spending remains visible inside the overall total."
          />
        ) : (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Category budgets">
            {categoryBudgets.map(item => {
              const meta = BUDGET_STATUS_META[item.status] || BUDGET_STATUS_META.unset;
              const isSelected = drilldown?.categoryId === item.categoryId;
              return (
                <li key={item.categoryId}>
                  <article className="wt-bud-cat-item" data-status={item.status}>
                    <div className="wt-wf-surface-header">
                      <div className="wt-wf-heading-block">
                        <strong>{item.categoryName}</strong>
                        <span className="wt-caption">
                          Net spent: <MoneyValue value={item.spentLabel} wrap />
                          {item.limitLabel ? <> · Limit: <MoneyValue value={item.limitLabel} wrap /></> : " · No limit set"}
                          {item.remainingLabel && <> / {item.status === "exceeded" ? "Over by" : "Remaining"}: <MoneyValue value={item.remainingLabel} wrap /></>}
                          {item.refundLabel ? <> · Refunds: <MoneyValue value={item.refundLabel} wrap /></> : null}
                        </span>
                      </div>
                      <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                    </div>

                    {item.percent != null && (
                      <Meter label={item.categoryName + " budget used"} percent={item.percent} />
                    )}

                    <div className="wt-wf-actions">
                      {onOpenDrilldown && (
                        <Button
                          ref={el => {
                            if (el) triggerRefs.current.set(item.categoryId, el);
                            else triggerRefs.current.delete(item.categoryId);
                          }}
                          variant={isSelected ? "filled" : "tonal"}
                          icon="receipt"
                          aria-pressed={isSelected}
                          aria-label={"View " + (item.entryCount ?? 0) + (item.entryCount === 1 ? " entry for " : " entries for ") + item.categoryName}
                          onClick={() => {
                            lastDrilldownId.current = item.categoryId;
                            onOpenDrilldown(item.categoryId);
                          }}
                        >
                          View {item.entryCount ?? 0} {item.entryCount === 1 ? "entry" : "entries"}
                        </Button>
                      )}
                      {onEditCategoryLimit && !readOnly && (
                        <Button
                          variant="text"
                          icon="edit"
                          aria-label={(item.limitLabel ? "Edit limit for " : "Set limit for ") + item.categoryName}
                          disabled={locked}
                          onClick={() => onEditCategoryLimit(item.categoryId)}
                        >
                          {item.limitLabel ? "Edit limit" : "Set limit"}
                        </Button>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        {drilldown && (
          <section className="wt-wf-drilldown" aria-label={"Contributing entries for " + drilldown.categoryName}>
            <div className="wt-wf-surface-header">
              <div className="wt-wf-heading-block">
                <h3>{drilldown.categoryName} entries</h3>
                <span className="wt-caption">
                  {monthLabel} · {currency} · Total net of refunds: <MoneyValue value={drilldown.totalLabel} wrap />
                </span>
              </div>
              {onCloseDrilldown && (
                <Button variant="text" icon="close" onClick={() => {
                  onCloseDrilldown();
                  const target = triggerRefs.current.get(drilldown.categoryId || lastDrilldownId.current);
                  target?.focus({ preventScroll: true });
                }}>Close</Button>
              )}
            </div>
            {drilldownEntries.length === 0 ? (
              <span className="wt-caption">No qualifying entries in this period.</span>
            ) : (
              <ul className="wt-wf-group wt-wf-reset-list" aria-label="Budget contributing entries">
                {drilldownEntries.map(entry => (
                  <li key={entry.id}>
                    <div className="wt-bud-cat-item">
                      <div className="wt-wf-surface-header">
                        <div className="wt-wf-heading-block">
                          <strong>{entry.name}</strong>
                          <span className="wt-caption">
                            {[entry.date, entry.accountName, entry.treatmentLabel].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        <MoneyValue value={entry.amountLabel} tone={entry.amountTone} wrap />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </StateView>
    </section>
  );
}

export default CategoryBudgetPanel;
