import { useEffect, useState } from "react";
import { InputChip } from "../../design-system/components/Chips";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./activity-insights.css";

const PAGE_SIZE = 25;

// Presentation only: filtering, authorization scope and reconciled totals are supplied by Core.
export function UnifiedActivityPanel({
  title = "Activity",
  rows = [],
  totalRecords = 0,
  totals = null,
  filters = {},
  activeChips = [],
  periods = [],
  accounts = [],
  categories = [],
  kinds = [
    { id: "all", label: "All activity" },
    { id: "income", label: "Income" },
    { id: "expense", label: "Expense" },
    { id: "refund", label: "Refund" },
    { id: "transfer", label: "Transfer" },
  ],
  onChangeFilter,
  onRemoveChip,
  onClearFilters,
  onExport,
  onSelectRow,
  selectionControl,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
}) {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const filterSignature = JSON.stringify([
    filters.query ?? "",
    filters.period ?? "",
    filters.kind ?? "all",
    filters.accountId ?? "",
    filters.categoryId ?? "",
  ]);
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [filterSignature]);

  const hasFilters = activeChips.length > 0 || Boolean(filters.query?.trim());
  const visibleRows = rows.slice(0, visibleLimit);
  const remaining = rows.length - visibleRows.length;

  return (
    <section className="wt-wf-surface wt-act-panel" aria-label={title}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>{title}</h2>
          {state === "ready" && (
            <span className="wt-caption" role="status">
              {remaining > 0
                ? `Showing ${visibleRows.length} of ${rows.length} matching (${totalRecords} total). Totals below explain all filtered rows.`
                : `Showing ${rows.length} of ${totalRecords}. Totals below explain only the filtered rows.`}
            </span>
          )}
        </div>
        {onExport && (
          <Button variant="tonal" icon="download" disabled={disabled || rows.length === 0} onClick={onExport}>
            Export filtered
          </Button>
        )}
      </div>

      <div className="wt-act-filters">
        <TextField
          label="Search activity"
          type="search"
          placeholder="Description, note or reference"
          value={filters.query ?? ""}
          disabled={disabled}
          onChange={event => onChangeFilter?.("query", event.target.value)}
        />
        {periods.length > 0 && (
          <SelectField label="Period" value={filters.period ?? ""} disabled={disabled} onChange={event => onChangeFilter?.("period", event.target.value)}>
            {periods.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </SelectField>
        )}
        <SelectField label="Kind" value={filters.kind ?? "all"} disabled={disabled} onChange={event => onChangeFilter?.("kind", event.target.value)}>
          {kinds.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
        </SelectField>
        {accounts.length > 0 && (
          <SelectField label="Account" value={filters.accountId ?? ""} disabled={disabled} onChange={event => onChangeFilter?.("accountId", event.target.value)}>
            <option value="">All accounts</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectField>
        )}
        {categories.length > 0 && (
          <SelectField label="Category" value={filters.categoryId ?? ""} disabled={disabled} onChange={event => onChangeFilter?.("categoryId", event.target.value)}>
            <option value="">All categories</option>
            <option value="__uncategorized__">Uncategorized</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        )}
      </div>

      {hasFilters && (
        <div className="wt-chips" role="group" aria-label="Active filters">
          {activeChips.map(chip => (
            <InputChip
              key={chip.id}
              label={chip.label}
              removeLabel={"Remove filter " + chip.label}
              disabled={disabled}
              onRemove={() => onRemoveChip?.(chip.id)}
            />
          ))}
          {onClearFilters && (
            <Button variant="text" disabled={disabled} onClick={onClearFilters}>Clear filters</Button>
          )}
        </div>
      )}

      {totals && (
        <div className="wt-act-totals" role="region" aria-label="Filtered activity totals">
          {totals.incomeLabel && (
            <div className="wt-act-total">
              <span className="wt-caption">Income</span>
              <strong><MoneyValue value={totals.incomeLabel} tone="success" wrap /></strong>
            </div>
          )}
          {totals.expenseLabel && (
            <div className="wt-act-total">
              <span className="wt-caption">Net spending</span>
              <strong><MoneyValue value={totals.expenseLabel} tone="error" wrap /></strong>
            </div>
          )}
          {totals.netLabel && (
            <div className="wt-act-total">
              <span className="wt-caption">Net cash flow</span>
              <strong><MoneyValue value={totals.netLabel} wrap /></strong>
            </div>
          )}
          {totals.excludedTransfersLabel && (
            <div className="wt-act-total">
              <span className="wt-caption">Transfers excluded</span>
              <strong><MoneyValue value={totals.excludedTransfersLabel} tone="muted" wrap /></strong>
            </div>
          )}
        </div>
      )}

      <StateView
        state={state === "ready" && totalRecords === 0 ? "empty" : state}
        loadingLabel="Loading activity…"
        errorTitle="Activity unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="receipt"
        emptyTitle="No activity recorded"
        emptyMessage="Add an income, expense or transfer to start building your timeline."
      >
        {rows.length === 0 ? (
          <StateNotice
            tone="neutral"
            icon="search"
            title="No matching rows"
            message="Adjust or clear your active filters to see other entries."
            actionLabel={onClearFilters ? "Clear filters" : undefined}
            onAction={onClearFilters}
            disabled={disabled}
          />
        ) : (
          <>
            <ul className="wt-wf-group wt-wf-reset-list" aria-label="Activity rows">
              {visibleRows.map(row => (
                <li key={row.id}>
                  <article className="wt-act-row">
                    <div className="wt-act-row-main">
                      <div className="wt-act-row-head">
                        <strong>{row.name}</strong>
                        {row.kindLabel && <StatusPill label={row.kindLabel} tone={row.kindTone || "neutral"} />}
                        {row.categoryName && <StatusPill label={row.categoryName} tone="secondary" />}
                        {row.unlinked && <StatusPill label="Unlinked" icon="unlink" tone="neutral" />}
                      </div>
                      <span className="wt-caption">
                        {[row.dateLabel, row.accountName, row.reference && "Ref " + row.reference].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <div className="wt-wf-actions">
                      <strong><MoneyValue value={row.amountLabel} tone={row.amountTone} wrap /></strong>
                      {selectionControl?.(row)}
                      {onSelectRow && (
                        <Button variant="text" aria-label={"Inspect " + row.name} disabled={disabled} onClick={() => onSelectRow(row.id)}>Inspect</Button>
                      )}
                    </div>
                  </article>
                </li>
              ))}
            </ul>
            {remaining > 0 && (
              <div className="wt-wf-actions">
                <Button variant="tonal" disabled={disabled} onClick={() => setVisibleLimit(limit => limit + PAGE_SIZE)}>
                  Show more ({remaining} remaining)
                </Button>
              </div>
            )}
          </>
        )}
      </StateView>
    </section>
  );
}

export default UnifiedActivityPanel;
