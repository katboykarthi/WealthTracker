import { useMemo, useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { FilterChip } from "../../design-system/components/Chips";
import { Button } from "../../design-system/components/Controls";
import { StateNotice } from "../shared/StateNotice";
import { LoadingSkeleton } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import "./imports-workflow.css";

const PAGE_SIZE = 20;

const ROW_FILTERS = [
  { id: "all", label: "All rows" },
  { id: "valid", label: "Valid" },
  { id: "duplicate", label: "Duplicates" },
  { id: "invalid", label: "Invalid" },
];

// Presentation only: duplicate detection, row errors and totals are supplied by Core.
export function ImportRowReviewList({
  title = "Review statement rows",
  rows = [],
  summary = null,
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onToggleRow,
  onSelectEligiblePage,
  onClearSelection,
  onConfirm,
  onCancel,
  onRetry,
  confirmLabel,
}) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const isPending = status === "pending";
  const locked = isPending || disabled || readOnly;

  const counts = useMemo(() => ({
    all: rows.length,
    valid: rows.filter(row => row.state === "valid").length,
    duplicate: rows.filter(row => row.state === "duplicate").length,
    invalid: rows.filter(row => row.state === "invalid").length,
    selected: rows.filter(row => row.selected && row.state !== "invalid").length,
  }), [rows]);

  const filtered = useMemo(() => (
    filter === "all" ? rows : rows.filter(row => row.state === filter)
  ), [rows, filter]);

  if (status === "loading") {
    return (
      <section className="wt-wf-surface wt-imp-wf" aria-label={title}>
        <LoadingSkeleton label={"Loading " + title.toLowerCase()} rows={4} />
      </section>
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const visibleEligibleIds = visible.filter(row => row.state !== "invalid").map(row => row.id);

  return (
    <section className="wt-wf-surface wt-imp-wf" aria-label={title} aria-busy={isPending || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>{title}</h2>
          <span className="wt-caption">
            Duplicates and invalid rows start unchecked. Check dates, signs and references before importing.
          </span>
        </div>
        <StatusPill
          label={counts.selected + " selected"}
          icon="checkCircle"
          tone={counts.selected > 0 ? "primary" : "neutral"}
          live
        />
      </div>

      {summary && (
        <div className="wt-imp-summary-bar" role="region" aria-label="Import summary">
          <div className="wt-imp-stat">
            <span className="wt-caption">Selected</span>
            <strong className="money" dir="ltr">{summary.selectedCount ?? counts.selected}</strong>
          </div>
          {summary.incomeLabel && (
            <div className="wt-imp-stat">
              <span className="wt-caption">Credits / Income</span>
              <strong><MoneyValue value={summary.incomeLabel} tone="success" wrap /></strong>
            </div>
          )}
          {summary.expenseLabel && (
            <div className="wt-imp-stat">
              <span className="wt-caption">Debits / Expenses</span>
              <strong><MoneyValue value={summary.expenseLabel} tone="error" wrap /></strong>
            </div>
          )}
          {summary.projectedBalanceLabel && (
            <div className="wt-imp-stat">
              <span className="wt-caption">Projected balance</span>
              <strong><MoneyValue value={summary.projectedBalanceLabel} wrap /></strong>
            </div>
          )}
        </div>
      )}

      {offline && (
        <StateNotice tone="offline" title="Offline" message="Reconnect before confirming this import. Your row selection is preserved." />
      )}

      <div className="wt-chips" role="group" aria-label="Filter import rows">
        {ROW_FILTERS.map(item => (
          <FilterChip
            key={item.id}
            label={item.label + " (" + counts[item.id] + ")"}
            selected={filter === item.id}
            onChange={() => { setFilter(item.id); setPage(0); }}
          />
        ))}
      </div>

      {!readOnly && (onSelectEligiblePage || onClearSelection) && (
        <div className="wt-wf-actions">
          {onClearSelection && (
            <Button variant="text" disabled={locked || counts.selected === 0} onClick={onClearSelection}>
              Clear selection
            </Button>
          )}
          {onSelectEligiblePage && (
            <Button variant="tonal" disabled={locked || !visibleEligibleIds.length} onClick={() => onSelectEligiblePage(visibleEligibleIds)}>
              Select valid on page
            </Button>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <StateNotice tone="neutral" icon="description" title="No rows to review" message="Upload a statement file with readable entries to begin reviewing." />
      ) : visible.length === 0 ? (
        <StateNotice tone="neutral" icon="search" title="No rows in this filter" message="Switch filters to inspect other rows from the file." />
      ) : (
        <div className="wt-wf-group" role="group" aria-label="Parsed statement rows">
          {visible.map(row => {
            const isInvalid = row.state === "invalid";
            const isDuplicate = row.state === "duplicate";
            const badge = isInvalid
              ? { label: "Invalid", icon: "error", tone: "error" }
              : isDuplicate
                ? { label: row.openingDay ? "Opening day" : "Duplicate", icon: "warning", tone: "warning" }
                : { label: "Valid", icon: "checkCircle", tone: "success" };
            return (
              <div key={row.id} className="wt-imp-row" data-state={row.state}>
                <Checkbox
                  checked={Boolean(row.selected) && !isInvalid}
                  disabled={locked || isInvalid}
                  onChange={next => onToggleRow?.(row.id, next)}
                >
                  <div className="wt-imp-row-content">
                    <div className="wt-imp-row-main">
                      <div className="wt-imp-row-badges">
                        <strong>{row.description || "Row " + row.line}</strong>
                        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />
                        {row.page != null && <StatusPill label={"Page " + row.page} tone="neutral" />}
                      </div>
                      <span className="wt-caption">
                        {[
                          "Row " + row.line,
                          row.date,
                          row.reference && "Ref " + row.reference,
                        ].filter(Boolean).join(" · ")}
                      </span>
                      {row.reason && <span className="wt-caption">{row.reason}</span>}
                      {row.expectedBalanceLabel && (
                        <span className="wt-caption">
                          Expected running balance: <MoneyValue value={row.expectedBalanceLabel} wrap />
                        </span>
                      )}
                    </div>
                    <div className="wt-imp-row-amount">
                      <MoneyValue value={row.amountLabel} tone={row.amountTone} wrap />
                      {row.runningBalanceLabel && (
                        <span className="wt-caption">
                          Bal: <MoneyValue value={row.runningBalanceLabel} wrap />
                        </span>
                      )}
                    </div>
                  </div>
                </Checkbox>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="wt-imp-pager">
          <Button variant="text" disabled={locked || currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            Previous
          </Button>
          <span role="status" dir="ltr">{currentPage + 1} / {totalPages}</span>
          <Button variant="text" disabled={locked || currentPage + 1 >= totalPages} onClick={() => setPage(currentPage + 1)}>
            Next
          </Button>
        </div>
      )}

      {status === "error" && (
        <StateNotice
          tone="error"
          title="Import not saved"
          message={statusMessage || "Your row selection is preserved. Retry or reduce the selection if needed."}
          actionLabel={onRetry ? "Retry import" : undefined}
          onAction={onRetry}
          disabled={locked || offline}
        />
      )}

      {status === "success" && (
        <StateNotice tone="success" title="Import completed" message={statusMessage || "Selected rows were added to your tracker."} />
      )}

      <WorkflowDialogActions
        cancelLabel="Cancel"
        onCancel={onCancel}
        confirmLabel={confirmLabel || "Import " + counts.selected + (counts.selected === 1 ? " row" : " rows")}
        pendingLabel="Importing…"
        pending={isPending}
        disabled={disabled || counts.selected === 0}
        offline={offline}
        readOnly={readOnly}
        onConfirm={onConfirm}
      />
    </section>
  );
}

export default ImportRowReviewList;
