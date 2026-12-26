import { useId } from "react";
import { MoneyValue, WorkflowDialogActions } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./portfolio-review.css";

// Controlled confirmation section for historical snapshots (no Modal wrapper; mounts inside Core modal).
// Matches docs/UI_CONTRACTS.md#historical-review-calculation.
export function HistoricalSnapshotReview({
  preview = null,
  sameDayCount = 0,
  status = "idle",
  statusMessage = "",
  offline = false,
  readOnly = false,
  onConfirm,
  onBack,
  onCancel,
}) {
  const headingId = useId();
  const safePreview = preview && typeof preview === "object" ? preview : null;
  const isPending = status === "pending";
  const isStale = status === "stale";
  const isError = status === "error";
  const count = Number.isFinite(Number(sameDayCount)) ? Math.max(0, Math.floor(Number(sameDayCount))) : 0;
  const liabilitiesUnknown = Boolean(
    safePreview && (safePreview.liabilitiesUnknown || safePreview.liabilitiesMinor === null)
  );
  const netLabel = safePreview && !liabilitiesUnknown ? safePreview.netLabel : "";
  const isNegativeNet = Boolean(
    safePreview && !liabilitiesUnknown && (
      Number.isFinite(safePreview.netMinor)
        ? safePreview.netMinor < 0
        : Boolean(netLabel && /^\s*(?:[A-Z]{3}\s+|[^\d\s+-]+\s*)?[−-]|^\s*\(.+\)\s*$/.test(String(netLabel)))
    )
  );
  const canConfirm = Boolean(safePreview) && !isPending && !isStale && !offline && !readOnly;

  const badge = isPending
    ? { label: "Saving…", icon: "sync", tone: "info" }
    : isStale
      ? { label: "Stale review", icon: "warning", tone: "warning" }
      : isError
        ? { label: "Save failed", icon: "error", tone: "error" }
        : readOnly
          ? { label: "Read-only", icon: "lock", tone: "neutral" }
          : !safePreview
            ? { label: "Incomplete", icon: "warning", tone: "warning" }
            : { label: "Confirm snapshot", icon: "history", tone: "info" };

  return (
    <section
      className="wt-pr-panel"
      aria-labelledby={headingId}
      aria-busy={isPending || undefined}
    >
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h3 id={headingId}>Review past net worth snapshot</h3>
          <span className="wt-caption">
            Saving this entry appends a historical record and leaves current holdings, loans and today&apos;s snapshot unchanged.
          </span>
        </div>
        <StatusPill label={badge.label} icon={badge.icon} tone={badge.tone} live={isPending} />
      </div>

      {offline && (
        <StateNotice
          tone="offline"
          title="You are offline"
          message="Reconnect before saving this historical snapshot."
        />
      )}
      {isStale && (
        <StateNotice
          tone="warning"
          icon="warning"
          title="Snapshots changed"
          message={statusMessage || "Refresh your history and review this snapshot again before saving."}
        />
      )}
      {isError && (
        <StateNotice
          tone="error"
          title="Snapshot not saved"
          message={statusMessage || "Your draft is preserved. Retry or go back to edit it."}
        />
      )}
      {count > 0 && (
        <StateNotice
          tone="warning"
          icon="warning"
          title={count === 1 ? "1 snapshot already exists on this date" : count + " snapshots already exist on this date"}
          message="Saving appends a separate entry with its own source label. Earlier samples are never overwritten."
        />
      )}

      {!safePreview ? (
        <StateNotice
          tone="warning"
          icon="warning"
          title="No snapshot preview available"
          message="Return to the form and complete the required fields before confirming."
        />
      ) : (
        <div className="wt-pr-card" role="region" aria-label="Historical snapshot summary">
          <dl className="wt-pr-dl">
            <div>
              <dt>Date</dt>
              <dd>{safePreview.date || "—"}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{safePreview.currency || "—"}</dd>
            </div>
            <div>
              <dt>Total assets</dt>
              <dd><MoneyValue value={safePreview.assetsLabel} wrap /></dd>
            </div>
            <div>
              <dt>Total liabilities</dt>
              <dd>
                {liabilitiesUnknown ? (
                  <StatusPill label="Unknown" icon="info" tone="warning" />
                ) : (
                  <MoneyValue value={safePreview.liabilitiesLabel} wrap />
                )}
              </dd>
            </div>
            <div>
              <dt>Net worth</dt>
              <dd>
                {liabilitiesUnknown ? (
                  <span className="wt-caption">Excluded from net trend (debt unknown)</span>
                ) : (
                  <div className="wt-wf-title-row">
                    <MoneyValue value={netLabel} tone={isNegativeNet ? "error" : undefined} wrap />
                    {isNegativeNet && <StatusPill label="Negative net" icon="warning" tone="error" />}
                  </div>
                )}
              </dd>
            </div>
            <div>
              <dt>Source / note</dt>
              <dd>{safePreview.source || "—"}</dd>
            </div>
          </dl>
        </div>
      )}

      <WorkflowDialogActions
        cancelLabel={onBack ? "Edit draft" : "Cancel"}
        onCancel={onBack || onCancel}
        confirmLabel="Save past snapshot"
        pendingLabel="Saving…"
        confirmIcon="history"
        pending={isPending}
        disabled={!canConfirm}
        offline={offline}
        readOnly={readOnly}
        onConfirm={onConfirm}
      />
    </section>
  );
}

export default HistoricalSnapshotReview;
