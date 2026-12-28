import { useId } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, TextAreaField } from "../../design-system/components/Controls";
import { TabList } from "../../design-system/components/Tabs";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./planning-tools.css";

const MODE_TABS = [
  { id: "trades", label: "Batch trades" },
  { id: "dividends", label: "Batch dividends" },
];

const ROW_STATE_META = {
  ready: { label: "Ready", icon: "checkCircle", tone: "success" },
  duplicate: { label: "Duplicate", icon: "warning", tone: "warning" },
  malformed: { label: "Invalid", icon: "error", tone: "error" },
};

// Presentation only: parsing pasted text, execution ordering and duplicate checks belong to Core.
export function BatchActivityReviewPanel({
  mode = "trades",
  onChangeMode,
  pasteText = "",
  onChangePasteText,
  onParse,
  rows = [],
  summaryLabel = "",
  state = "ready",
  errorMessage = "",
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onToggleRow,
  onSelectReady,
  onClearSelection,
  onConfirm,
  onCancel,
  onRetry,
}) {
  const headingId = useId();
  const tabId = useId();
  const panelId = useId();
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : [];
  const isPending = status === "pending";
  const isStale = status === "stale";
  const isError = status === "error";
  const locked = disabled || readOnly || isPending || isStale || state !== "ready";
  const hasTabList = Boolean(onChangeMode);
  const idCounts = safeRows.reduce((counts, row) => {
    const key = String(row.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());
  const readyRows = safeRows.filter(row => row.state === "ready" && idCounts.get(String(row.id ?? "")) <= 1);
  const selectedReadyCount = readyRows.filter(row => Boolean(row.selected)).length;
  const canParse = Boolean(onParse) && !locked && Boolean(String(pasteText ?? "").trim());
  const canConfirm = selectedReadyCount > 0 && !locked && !offline;

  return (
    <section
      className="wt-wf-surface wt-pt-panel"
      aria-labelledby={headingId}
      aria-busy={isPending || undefined}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Batch activity review</h2>
          <span className="wt-caption">
            Rows preserve source order. Duplicate and invalid entries cannot be selected or posted.
          </span>
        </div>
        <StatusPill
          label={isPending ? "Saving…" : readOnly ? "Read-only" : "Review required"}
          icon={isPending ? "sync" : readOnly ? "lock" : "receipt"}
          tone={isPending ? "info" : "neutral"}
          live={isPending}
        />
      </div>

      {hasTabList && (
        <TabList
          id={tabId}
          panelId={panelId}
          label="Batch activity type"
          tabs={MODE_TABS}
          active={mode}
          onSelect={next => { if (!locked) onChangeMode(next); }}
        />
      )}

      <div
        id={panelId}
        className="wt-pt-panel"
        role={hasTabList ? "tabpanel" : undefined}
        aria-labelledby={hasTabList ? tabId + "-" + mode : undefined}
      >
        {isStale && (
          <StateNotice
            tone="warning"
            icon="warning"
            title="Records changed"
            message={statusMessage || "Re-check pasted rows before confirming this batch."}
          />
        )}
        {isError && state === "ready" && (
          <StateNotice
            tone="error"
            title="Batch not saved"
            message={statusMessage || "Your pasted rows are preserved. Review and retry."}
            actionLabel={onRetry ? "Retry" : undefined}
            onAction={onRetry}
            disabled={isPending || offline || disabled}
          />
        )}
        {offline && (
          <StateNotice
            tone="offline"
            title="Offline"
            message="Reconnect before confirming pasted entries. Review stays available offline."
          />
        )}

        {onChangePasteText && !readOnly && (
          <div className="wt-pt-card">
            <TextAreaField
              label={mode === "dividends" ? "Paste dividend rows" : "Paste trade rows"}
              rows={4}
              value={pasteText ?? ""}
              disabled={locked}
              placeholder={mode === "dividends"
                ? "One row per line: Date, Holding, Amount, Currency"
                : "One row per line: Date, Side, Holding, Quantity, Price, Fee"}
              hint="Nothing is saved when previewing rows."
              onChange={event => onChangePasteText(event.target.value)}
            />
            <div className="wt-wf-actions">
              <Button variant="tonal" icon="search" disabled={!canParse} onClick={onParse}>
                Preview rows
              </Button>
            </div>
          </div>
        )}

        <StateView
          state={state}
          loadingLabel="Checking pasted rows…"
          errorTitle="Could not check pasted rows"
          errorMessage={errorMessage}
          onRetry={onRetry}
          offline={false}
        >
          {safeRows.length === 0 ? (
            <StateNotice
              tone="neutral"
              icon="description"
              title="No rows reviewed yet"
              message={readOnly
                ? "No pasted rows are loaded for review."
                : "Paste one or more rows and choose Preview rows to inspect validation and duplicates."}
            />
          ) : (
            <>
              <div className="wt-wf-surface-header">
                <span className="wt-caption">
                  {summaryLabel || (selectedReadyCount + " of " + readyRows.length + " ready selected (" + safeRows.length + " total)")}
                </span>
                {!readOnly && (onSelectReady || onClearSelection) && (
                  <div className="wt-wf-actions">
                    {onSelectReady && (
                      <Button variant="text" disabled={locked || readyRows.length === 0} onClick={onSelectReady}>
                        Select ready
                      </Button>
                    )}
                    {onClearSelection && (
                      <Button variant="text" disabled={locked || selectedReadyCount === 0} onClick={onClearSelection}>
                        Clear
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <ul className="wt-wf-group wt-wf-reset-list" aria-label="Reviewed batch activity rows">
                {safeRows.map((row, idx) => {
                  const rowKeyRaw = String(row.id ?? "");
                  const duplicateId = idCounts.get(rowKeyRaw) > 1;
                  const rowKey = duplicateId || !rowKeyRaw
                    ? `${rowKeyRaw || "batch-row"}-${idx}`
                    : rowKeyRaw;
                  const meta = duplicateId
                    ? { label: "Duplicate ID", icon: "warning", tone: "warning" }
                    : (ROW_STATE_META[row.state] || ROW_STATE_META.malformed);
                  const blocked = row.state !== "ready" || duplicateId;
                  const hasId = row.id !== undefined && row.id !== null && row.id !== "";
                  const orderNo = row.index !== undefined && row.index !== null ? row.index : idx + 1;
                  const subLine = [
                    "#" + orderNo,
                    row.kind,
                    row.date,
                    row.quantityLabel,
                    row.priceLabel && "@ " + row.priceLabel,
                    row.currency,
                  ].filter(Boolean).join(" · ");
                  const showCheck = Boolean(onToggleRow) && !readOnly && hasId;

                  return (
                    <li key={rowKey}>
                      <div
                        className="wt-pt-row"
                        data-blocked={blocked || undefined}
                        data-no-check={!showCheck || undefined}
                      >
                        {showCheck && (
                          <Checkbox
                            label={[
                              "Include row",
                              String(orderNo),
                              row.instrumentLabel || "Unnamed row",
                              row.date,
                            ].filter(Boolean).join(" ")}
                            checked={Boolean(row.selected) && !blocked}
                            disabled={locked || blocked}
                            onChange={checked => onToggleRow(row.id, checked)}
                          />
                        )}
                        <div className="wt-pt-row-body">
                          <div className="wt-pt-row-main">
                            <div className="wt-wf-title-row">
                              <strong>{row.instrumentLabel || "Unnamed entry"}</strong>
                              <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                            </div>
                            <span className="wt-caption">{subLine}</span>
                            {row.reason && <span className="wt-caption">{row.reason}</span>}
                          </div>
                          <div className="wt-pt-row-end">
                            <strong><MoneyValue value={row.amountLabel} wrap /></strong>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </StateView>

        <WorkflowDialogActions
          cancelLabel="Cancel"
          onCancel={onCancel}
          confirmLabel={selectedReadyCount === 1 ? "Post 1 row" : "Post " + selectedReadyCount + " rows"}
          pendingLabel="Posting…"
          confirmIcon="checkCircle"
          pending={isPending}
          disabled={!canConfirm}
          offline={offline}
          readOnly={readOnly}
          onConfirm={onConfirm}
        />
      </div>
    </section>
  );
}

export default BatchActivityReviewPanel;
