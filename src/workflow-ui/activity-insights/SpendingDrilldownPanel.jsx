import { useRef } from "react";
import { Button } from "../../design-system/components/Controls";
import { Meter } from "../../design-system/components/Finance";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./activity-insights.css";

// Presentation only: recurring vs one-off classification, category totals and refund rules belong to Core.
export function SpendingDrilldownPanel({
  periodLabel = "",
  currency = "INR",
  summary = null,
  categories = [],
  majorExpenses = [],
  selectedCategory = null,
  onSelectCategory,
  onClearSelection,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
}) {
  const triggerRefs = useRef(new Map());
  const isEmpty = state === "ready" && !summary && categories.length === 0 && majorExpenses.length === 0;

  return (
    <section className="wt-wf-surface wt-act-panel" aria-label="Spending analysis">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Spending breakdown{periodLabel ? " · " + periodLabel : ""}</h2>
          <span className="wt-caption">
            Transfers are excluded. Select any category to inspect the exact entries behind its total ({currency}).
          </span>
        </div>
      </div>

      <StateView
        state={isEmpty ? "empty" : state}
        loadingLabel="Loading spending breakdown…"
        errorTitle="Spending breakdown unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="timeline"
        emptyTitle="No spending data for this period"
        emptyMessage="Choose a period with dated expenses or refunds."
      >
        {summary && (
          <div className="wt-act-totals" role="region" aria-label="Recurring vs one-off split">
            <div className="wt-act-total">
              <span className="wt-caption">Total net spending</span>
              <strong><MoneyValue value={summary.totalLabel} tone="error" wrap /></strong>
            </div>
            <div className="wt-act-total">
              <span className="wt-caption">Recurring</span>
              <strong><MoneyValue value={summary.recurringLabel} wrap /></strong>
            </div>
            <div className="wt-act-total">
              <span className="wt-caption">One-off</span>
              <strong><MoneyValue value={summary.oneOffLabel} wrap /></strong>
            </div>
            {summary.refundsLabel && (
              <div className="wt-act-total">
                <span className="wt-caption">Refunds netted</span>
                <strong><MoneyValue value={summary.refundsLabel} tone="success" wrap /></strong>
              </div>
            )}
          </div>
        )}

        {categories.length > 0 && (
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Spending by category">
            {categories.map(cat => {
              const active = selectedCategory?.categoryId === cat.categoryId;
              return (
                <li key={cat.categoryId}>
                  <div className="wt-act-row">
                    <div className="wt-act-row-main">
                      <div className="wt-act-row-head">
                        <strong>{cat.categoryName}</strong>
                        <StatusPill label={cat.count + (cat.count === 1 ? " row" : " rows")} tone="neutral" />
                      </div>
                      {cat.percent != null && <Meter label={cat.categoryName + " share of spending"} percent={cat.percent} />}
                    </div>
                    <div className="wt-wf-actions">
                      <strong><MoneyValue value={cat.amountLabel} wrap /></strong>
                      {onSelectCategory && (
                        <Button
                          ref={el => {
                            if (el) triggerRefs.current.set(cat.categoryId, el);
                            else triggerRefs.current.delete(cat.categoryId);
                          }}
                          variant={active ? "filled" : "tonal"}
                          aria-pressed={active}
                          aria-label={(active ? "Selected " : "Drill down into ") + cat.categoryName}
                          disabled={disabled}
                          onClick={() => onSelectCategory(cat.categoryId)}
                        >
                          {active ? "Selected" : "Drill down"}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {selectedCategory && (
          <section className="wt-wf-drilldown" aria-label={"Rows for " + selectedCategory.categoryName}>
            <div className="wt-wf-surface-header">
              <strong>{selectedCategory.categoryName} · <MoneyValue value={selectedCategory.totalLabel} wrap /></strong>
              {onClearSelection && (
                <Button variant="text" icon="close" disabled={disabled} onClick={() => {
                  onClearSelection();
                  triggerRefs.current.get(selectedCategory.categoryId)?.focus({ preventScroll: true });
                }}>Clear selection</Button>
              )}
            </div>
            {selectedCategory.rows?.length ? (
              <ul className="wt-wf-group wt-wf-reset-list">
                {selectedCategory.rows.map(row => (
                  <li key={row.id}>
                    <div className="wt-act-row">
                      <div className="wt-act-row-main">
                        <strong>{row.name}</strong>
                        <span className="wt-caption">{[row.date, row.accountName, row.recurrenceLabel].filter(Boolean).join(" · ")}</span>
                      </div>
                      <MoneyValue value={row.amountLabel} tone={row.amountTone} wrap />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <StateNotice tone="neutral" message="No qualifying entries in this category." />
            )}
          </section>
        )}

        {majorExpenses.length > 0 && (
          <div className="wt-wf-grid-single" role="region" aria-label="Major expenses">
            <h3 className="wt-wf-group-title">Largest expenses</h3>
            <ul className="wt-wf-group wt-wf-reset-list">
              {majorExpenses.map(item => (
                <li key={item.id}>
                  <div className="wt-act-row">
                    <div className="wt-act-row-main">
                      <strong>{item.name}</strong>
                      <span className="wt-caption">{[item.date, item.categoryName].filter(Boolean).join(" · ")}</span>
                    </div>
                    <strong><MoneyValue value={item.amountLabel} tone="error" wrap /></strong>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </StateView>
    </section>
  );
}

export default SpendingDrilldownPanel;
