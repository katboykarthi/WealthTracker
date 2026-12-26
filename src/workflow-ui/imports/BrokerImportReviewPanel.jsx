import { Checkbox } from "../../design-system/components/Checkbox";
import { TextField } from "../../design-system/components/Controls";
import { UploadPreview } from "../../features/imports/UploadPreview";
import { AccountSelector } from "../accounts-preview/AccountSelector";
import { StateNotice } from "../shared/StateNotice";
import { LoadingSkeleton } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import "./imports-workflow.css";

// Presentation only: FIFO matching, proposed quote listing resolution and charge totals belong to Core.
export function BrokerImportReviewPanel({
  fileKind = "trade_book",
  uploadPreview = null,
  brokerNickname = "",
  nicknameError = "",
  onChangeNickname,
  cashAccountProps = null,
  chargesSummary = null,
  rows = [],
  resultSummary = [],
  status = "idle",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
  onToggleRow,
  onChangeListing,
  onConfirm,
  onCancel,
  onRetry,
}) {
  const isPending = status === "pending";
  const locked = isPending || disabled || readOnly;
  const selectedCount = rows.filter(row => row.selected && row.state !== "invalid").length;
  const isLedger = fileKind === "broker_ledger";

  if (status === "loading") {
    return (
      <section className="wt-wf-surface wt-imp-wf" aria-label="Broker import review">
        <LoadingSkeleton label="Loading broker report rows" rows={4} />
      </section>
    );
  }

  const kindMeta = fileKind === "holdings_snapshot"
    ? { label: "Holdings snapshot", icon: "timeline" }
    : fileKind === "broker_ledger"
      ? { label: "Read-only cash ledger", icon: "receipt" }
      : { label: "Trade book", icon: "bonds" };

  return (
    <section className="wt-wf-surface wt-imp-wf" aria-label="Broker import review" aria-busy={isPending || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Review broker import</h2>
          <span className="wt-caption">
            {isLedger
              ? "Cash ledger review is read-only. Nothing is posted to accounts or holdings."
              : "Check proposed quote listings, duplicate matches and execution order before saving."}
          </span>
        </div>
        <StatusPill label={kindMeta.label} icon={kindMeta.icon} tone="info" />
      </div>

      {uploadPreview && <UploadPreview {...uploadPreview} />}

      {!isLedger && onChangeNickname && (
        <TextField
          label="Broker nickname"
          maxLength={40}
          value={brokerNickname}
          disabled={locked}
          error={nicknameError}
          hint="Use a distinct nickname per broker account."
          onChange={event => onChangeNickname(event.target.value)}
        />
      )}

      {!isLedger && cashAccountProps && (
        <AccountSelector {...cashAccountProps} disabled={locked || cashAccountProps.disabled} offline={offline} readOnly={readOnly} />
      )}

      {chargesSummary && (
        <StateNotice tone="info" icon="receipt" title="Itemized charges">
          <span>{chargesSummary.message}</span>
          {chargesSummary.totalLabel && (
            <strong>Total charges: <MoneyValue value={chargesSummary.totalLabel} /></strong>
          )}
        </StateNotice>
      )}

      {offline && (
        <StateNotice tone="offline" title="Offline" message="Reconnect before saving broker imports. Your review selections stay intact." />
      )}

      {rows.length === 0 ? (
        <StateNotice tone="neutral" icon="description" title="No broker rows found" message="Upload a supported trade book, holdings snapshot or cash ledger to review." />
      ) : (
      <div className="wt-wf-group" role="group" aria-label="Broker rows to review">
        {rows.map(row => {
          const isInvalid = row.state === "invalid";
          const badge = isInvalid
            ? { label: "Invalid", icon: "error", tone: "error" }
            : row.state === "matched"
              ? { label: "Matched", icon: "link", tone: "info" }
              : row.state === "duplicate"
                ? { label: "Duplicate", icon: "warning", tone: "warning" }
                : { label: row.sideLabel || "New", icon: "checkCircle", tone: "success" };

          const rowBody = (
            <div className="wt-imp-row-content">
              <div className="wt-imp-row-main">
                <div className="wt-imp-row-badges">
                  <strong>{row.name || "Row " + row.line}</strong>
                  <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} />
                </div>
                <span className="wt-caption">
                  {[
                    "Row " + row.line,
                    row.dateTime || row.date,
                    row.quantityLabel,
                    row.priceLabel,
                    row.reference && "Ref " + row.reference,
                  ].filter(Boolean).join(" · ")}
                </span>
                {row.note && <span className="wt-caption">{row.note}</span>}
              </div>
              {row.amountLabel && (
                <div className="wt-imp-row-amount">
                  <MoneyValue value={row.amountLabel} tone={row.amountTone} wrap />
                  {row.feesLabel && <span className="wt-caption">Fees: <MoneyValue value={row.feesLabel} wrap /></span>}
                </div>
              )}
            </div>
          );

          return (
            <div key={row.id} className="wt-imp-row" data-state={row.state}>
              {isLedger || readOnly ? rowBody : (
                <Checkbox
                  checked={Boolean(row.selected) && !isInvalid}
                  disabled={locked || isInvalid}
                  onChange={next => onToggleRow?.(row.id, next)}
                >
                  {rowBody}
                </Checkbox>
              )}
              {row.proposedListing != null && (
                <div className="wt-imp-listing">
                  {onChangeListing && !readOnly && !isInvalid && !isLedger ? (
                    <TextField
                      label={"Proposed quote listing for " + (row.name || "row " + row.line)}
                      value={row.proposedListing}
                      disabled={locked}
                      hint="Format: EXCHANGE:SYMBOL (e.g. NSE:INFY or BSE:INFY)"
                      error={row.listingError}
                      onChange={event => onChangeListing(row.id, event.target.value)}
                    />
                  ) : (
                    <span className="wt-caption">
                      Proposed listing: <strong>{row.proposedListing || "Unmapped"}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {resultSummary.length > 0 && (
        <section className="wt-imp-summary-bar" aria-label="Resulting holdings preview">
          {resultSummary.map(item => (
            <div key={item.id} className="wt-imp-stat">
              <span className="wt-caption">{item.name}</span>
              <strong>{item.sharesLabel}</strong>
              {item.costLabel && <span className="wt-caption">Cost: <MoneyValue value={item.costLabel} /></span>}
            </div>
          ))}
        </section>
      )}

      {status === "error" && (
        <StateNotice
          tone="error"
          title="Broker import not saved"
          message={statusMessage || "Your selections are preserved. Retry when ready."}
          actionLabel={onRetry ? "Retry" : undefined}
          onAction={onRetry}
          disabled={locked || offline}
        />
      )}
      {status === "success" && (
        <StateNotice tone="success" title="Broker import saved" message={statusMessage || "Holdings updated."} />
      )}

      <WorkflowDialogActions
        cancelLabel={isLedger ? "Close" : "Cancel"}
        onCancel={onCancel}
        confirmLabel={isLedger ? undefined : "Import " + selectedCount + (selectedCount === 1 ? " row" : " rows")}
        pendingLabel="Saving…"
        pending={isPending}
        disabled={disabled || selectedCount === 0}
        offline={offline}
        readOnly={readOnly || isLedger}
        onConfirm={isLedger ? undefined : onConfirm}
      />
    </section>
  );
}

export default BrokerImportReviewPanel;
