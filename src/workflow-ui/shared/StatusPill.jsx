import Icon from "../../design-system/Icon";
import "./workflow-ui.css";

export function StatusPill({ label, icon, tone = "neutral", live = false }) {
  return (
    <span className="wt-wf-pill" data-tone={tone} role={live ? "status" : undefined}>
      {icon && <Icon name={icon} size={15} />}
      <span>{label}</span>
    </span>
  );
}

export default StatusPill;
