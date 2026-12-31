import Icon from "../Icon";
import { AnimatedValue } from "./AnimatedValue";
import "./financial-row.css";

export function FinancialRow({ label, value, detail, icon, tone = "primary" }) {
  return (
    <div className="wt-financial-row" data-long={String(value).length > 12}>
      <span className="wt-leading" style={{
        background: "var(--md-sys-color-" + tone + "-container)",
        color: "var(--md-sys-color-on-" + tone + "-container)",
      }}>
        <Icon name={icon} size={20} />
      </span>
      <span>{label}{detail && <span className="wt-caption">{detail}</span>}</span>
      <strong className="money" style={{ color: "var(--md-sys-color-" + tone + ")" }}><AnimatedValue value={value} /></strong>
    </div>
  );
}
