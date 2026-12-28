import { Button } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./budgets-recurrence.css";

const STATE_META = {
  overdue: { label: "Overdue · unposted", icon: "warning", tone: "error" },
  pending: { label: "Due · unposted", icon: "pending", tone: "warning" },
  upcoming: { label: "Upcoming", icon: "calendar", tone: "info" },
  confirmed: { label: "Posted", icon: "checkCircle", tone: "success" },
  skipped: { label: "Skipped", icon: "cancel", tone: "neutral" },
  stopped: { label: "Stopped", icon: "archive", tone: "neutral" },
};

const ACTIONABLE = new Set(["overdue", "pending", "upcoming"]);

// Presentation only: occurrence scheduling, duplicate posting guards and persistence belong to Core.
export function RecurringSchedulePanel({
  items = [],
  pendingSummaryLabel = "",
  pendingItemId = "",
  mutationError = "",
  onRetryMutation,
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onCreateTemplate,
  onConfirmPost,
  onSkipOccurrence,
  onStopTemplate,
}) {
  const actionable = items.filter(item => ACTIONABLE.has(item.status));
  const others = items.filter(item => !ACTIONABLE.has(item.status));
  const locked = disabled || offline || readOnly;

  function renderItem(item) {
    const meta = STATE_META[item.status] || STATE_META.pending;
    const isItemBusy = pendingItemId === item.id;
    const itemLocked = locked || Boolean(pendingItemId);
    return (
      <li key={item.id}>
        <article className="wt-rec-item" data-status={item.status} aria-busy={isItemBusy || undefined}>
          <div className="wt-wf-surface-header">
            <div className="wt-wf-heading-block">
              <div className="wt-wf-title-row">
                <strong>{item.name}</strong>
                <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                {item.cadenceLabel && <StatusPill label={item.cadenceLabel} tone="info" />}
              </div>
              <span className="wt-caption">
                {[item.direction === "income" ? "Income" : "Expense", item.categoryName, item.dueDate && "Due " + item.dueDate, item.accountName].filter(Boolean).join(" · ")}
              </span>
            </div>
            <strong><MoneyValue value={item.amountLabel} tone={item.direction === "income" ? "success" : "error"} wrap /></strong>
          </div>

          {!readOnly && ACTIONABLE.has(item.status) && (
            <div className="wt-wf-actions">
              {onStopTemplate && (
                <Button variant="text" aria-label={"Stop template " + item.name} disabled={itemLocked} onClick={() => onStopTemplate(item.id)}>Stop template</Button>
              )}
              {onSkipOccurrence && (
                <Button variant="text" aria-label={"Skip " + item.name} disabled={itemLocked} onClick={() => onSkipOccurrence(item.id)}>Skip</Button>
              )}
              {onConfirmPost && (
                <Button
                  variant="tonal"
                  icon={isItemBusy ? "sync" : "check"}
                  aria-label={(isItemBusy ? "Posting… " : "Confirm & post ") + item.name}
                  aria-busy={isItemBusy || undefined}
                  disabled={itemLocked}
                  onClick={() => onConfirmPost(item.id)}
                >
                  {isItemBusy ? "Posting…" : "Confirm & post"}
                </Button>
              )}
            </div>
          )}
        </article>
      </li>
    );
  }

  return (
    <section className="wt-wf-surface wt-bud-panel" aria-label="Recurring schedules">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Recurring items</h2>
          <span className="wt-caption">
            Pending items are excluded from actual spending and balances until you confirm each occurrence.
          </span>
        </div>
        {!readOnly && onCreateTemplate && (
          <Button icon="add" disabled={locked} onClick={onCreateTemplate}>New template</Button>
        )}
      </div>

      {mutationError && (
        <StateNotice
          tone="error"
          title="Could not update recurring item"
          message={mutationError}
          actionLabel={onRetryMutation ? "Retry" : undefined}
          onAction={onRetryMutation}
          disabled={disabled || offline || Boolean(pendingItemId)}
        />
      )}

      <StateView
        state={state === "ready" && items.length === 0 ? "empty" : state}
        loadingLabel="Loading recurring items…"
        errorTitle="Recurring schedules unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="calendar"
        emptyTitle="No recurring templates"
        emptyMessage="Add repeating bills, salary or subscriptions to confirm once per period."
      >
        {actionable.length > 0 && (
          <div className="wt-wf-grid-single" role="region" aria-label="Pending recurring occurrences">
            <h3 className="wt-wf-group-title">
              Due &amp; upcoming ({actionable.length}){pendingSummaryLabel ? " · " + pendingSummaryLabel : ""}
            </h3>
            <ul className="wt-wf-group wt-wf-reset-list">{actionable.map(renderItem)}</ul>
          </div>
        )}
        {others.length > 0 && (
          <div className="wt-wf-grid-single" role="region" aria-label="Posted and inactive templates">
            <h3 className="wt-wf-group-title">Posted, skipped &amp; stopped ({others.length})</h3>
            <ul className="wt-wf-group wt-wf-reset-list">{others.map(renderItem)}</ul>
          </div>
        )}
      </StateView>
    </section>
  );
}

export default RecurringSchedulePanel;
