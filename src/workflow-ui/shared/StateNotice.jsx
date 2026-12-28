import Icon from "../../design-system/Icon";
import { Button } from "../../design-system/components/Controls";
import "./workflow-ui.css";

const TONE_ICONS = {
  info: "info",
  success: "checkCircle",
  warning: "warning",
  error: "error",
  offline: "offline",
  neutral: "info",
};

export function StateNotice({
  tone = "neutral",
  icon,
  title,
  message,
  children,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  disabled = false,
  role,
}) {
  const effectiveTone = tone === "offline" ? "warning" : tone;
  const effectiveIcon = icon || TONE_ICONS[tone] || "info";
  const effectiveRole = role ?? (effectiveTone === "error" ? "alert" : "status");
  return (
    <div className="wt-wf-notice" data-tone={effectiveTone} role={effectiveRole}>
      <Icon name={effectiveIcon} size={20} />
      <div className="wt-wf-notice-body">
        {title && <strong className="wt-wf-notice-title">{title}</strong>}
        {message && <span>{message}</span>}
        {children}
      </div>
      {(onAction || onSecondaryAction) && (
        <div className="wt-wf-notice-actions">
          {onSecondaryAction && secondaryActionLabel && (
            <Button variant="text" disabled={disabled} onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
          {onAction && actionLabel && (
            <Button variant={effectiveTone === "error" ? "tonal" : "text"} disabled={disabled} onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default StateNotice;
