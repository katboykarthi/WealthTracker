import Icon from "../../design-system/Icon";
import { StatusPill } from "../shared/StatusPill";
import "./activity-insights.css";

const DEFAULT_ACTIONS = [
  { id: "expense", label: "Log expense", icon: "expense" },
  { id: "income", label: "Log income", icon: "income" },
  { id: "transfer", label: "Transfer", icon: "compare" },
  { id: "import", label: "Import statement", icon: "upload" },
  { id: "link_unassigned", label: "Link unassigned", icon: "link" },
];

// Presentation only: routing and return-to-origin behavior are owned by Core.
export function QuickActionsBar({
  title = "Quick actions",
  returnLabel = "",
  actions = DEFAULT_ACTIONS,
  disabled = false,
  offline = false,
  readOnly = false,
  onAction,
}) {
  if (readOnly) return null;
  return (
    <section className="wt-wf-surface wt-act-panel" aria-label={title}>
      <div className="wt-wf-surface-header">
        <h2>{title}</h2>
        {returnLabel && <span className="wt-caption">{returnLabel}</span>}
      </div>
      <div className="wt-qa-grid">
        {actions.map(item => (
          <button
            key={item.id}
            type="button"
            className="wt-qa-btn"
            disabled={disabled || item.disabled || (offline && item.requiresOnline !== false)}
            onClick={() => onAction?.(item.id)}
          >
            <span className="wt-qa-btn-top">
              <Icon name={item.icon || "add"} size={22} />
              {item.badge != null && (
                <StatusPill label={String(item.badge)} tone={item.badgeTone || "warning"} />
              )}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default QuickActionsBar;
