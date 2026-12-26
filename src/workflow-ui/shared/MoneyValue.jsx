import { Button } from "../../design-system/components/Controls";
import "./workflow-ui.css";

// Renders a preformatted monetary string supplied by Core. Never parses or converts numbers.
export function MoneyValue({ value, tone, wrap = false, prefixLabel, className = "" }) {
  const display = value != null && String(value).trim() !== "" ? String(value) : "—";
  return (
    <span
      className={"wt-wf-money money " + className}
      data-tone={tone}
      data-wrap={wrap || undefined}
      dir="ltr"
    >
      {prefixLabel && <span className="wt-wf-sr-only">{prefixLabel} </span>}
      {display}
    </span>
  );
}

export function WorkflowDialogActions({
  cancelLabel = "Cancel",
  onCancel,
  confirmLabel = "Confirm",
  confirmVariant = "filled",
  pendingLabel = "Saving…",
  confirmType = "button",
  confirmForm,
  confirmIcon,
  onConfirm,
  pending = false,
  disabled = false,
  offline = false,
  offlineBlocksConfirm = true,
  readOnly = false,
  retryLabel,
  onRetry,
}) {
  const blocked = pending || disabled || readOnly || (offline && offlineBlocksConfirm);
  return (
    <div className="wt-wf-actions">
      {onCancel && (
        <Button variant="text" disabled={pending} onClick={onCancel}>
          {cancelLabel}
        </Button>
      )}
      {onRetry && retryLabel && !pending && (
        <Button variant="tonal" icon="refresh" disabled={disabled || offline} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
      {!readOnly && (onConfirm || confirmType === "submit") && (
        <Button
          type={confirmType}
          form={confirmForm}
          variant={confirmVariant}
          icon={pending ? "sync" : confirmIcon}
          disabled={blocked}
          aria-busy={pending || undefined}
          onClick={confirmType === "submit" ? undefined : () => { if (!blocked) onConfirm?.(); }}
        >
          {pending ? pendingLabel : confirmLabel}
        </Button>
      )}
    </div>
  );
}

export default MoneyValue;
