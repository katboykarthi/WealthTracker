import { Button } from "../../design-system/components/Controls";
import { EmptyState } from "../../design-system/components/Finance";
import { StateNotice } from "./StateNotice";
import "./workflow-ui.css";

export function LoadingSkeleton({ label = "Loading…", rows = 3 }) {
  return (
    <div className="wt-wf-skeleton" role="status" aria-busy="true" aria-label={label}>
      <span className="wt-wf-sr-only">{label}</span>
      <span className="wt-wf-skeleton-bar" data-size="title" aria-hidden="true" />
      {Array.from({ length: rows }, (_, index) => (
        <span
          key={index}
          className="wt-wf-skeleton-bar"
          data-size={index === rows - 1 ? "short" : "full"}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function StateView({
  state = "ready",
  loadingLabel = "Loading…",
  skeletonRows = 3,
  errorTitle = "Could not load this section",
  errorMessage,
  onRetry,
  retryLabel = "Try again",
  offline = false,
  offlineMessage = "You appear to be offline. Showing saved information only.",
  emptyIcon = "wallet",
  emptyTitle = "Nothing here yet",
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
  children,
}) {
  if (state === "loading") {
    return <LoadingSkeleton label={loadingLabel} rows={skeletonRows} />;
  }
  if (state === "error") {
    return (
      <StateNotice
        tone="error"
        title={errorTitle}
        message={errorMessage || "Please try again. Your existing records are unchanged."}
        actionLabel={onRetry ? retryLabel : undefined}
        onAction={onRetry}
      />
    );
  }
  if (state === "empty") {
    return (
      <div className="wt-wf-grid-single">
        {offline && <StateNotice tone="offline" title="Offline" message={offlineMessage} />}
        <EmptyState icon={emptyIcon} title={emptyTitle}>
          {emptyMessage && <span>{emptyMessage}</span>}
          {onEmptyAction && emptyActionLabel && (
            <Button variant="tonal" icon="add" onClick={onEmptyAction}>{emptyActionLabel}</Button>
          )}
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      {offline && <StateNotice tone="offline" title="Offline" message={offlineMessage} />}
      {children}
    </>
  );
}

export default StateView;
