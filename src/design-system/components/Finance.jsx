import Icon from "../Icon";
import { ConnectedGroup, Progress } from "./Controls";
import { FinancialRow } from "./FinancialRow";
import "./finance.css";

export function FinancePage({ title, action, children }) {
  return (
    <div className="wt-finance">
      <header><h1>{title}</h1>{action}</header>
      {children}
    </div>
  );
}

export function Summary({ items }) {
  return (
    <div className="wt-summary">
      <ConnectedGroup>
        {items.map(item => <FinancialRow key={item.label} {...item} />)}
      </ConnectedGroup>
    </div>
  );
}

export function EmptyState({ icon, title, children }) {
  return (
    <div className="wt-empty">
      <span className="wt-leading"><Icon name={icon} /></span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Meter({ label, percent, suffix = "%" }) {
  return (
    <div className="wt-meter">
      <span>{percent}{suffix}</span>
      <Progress label={label} value={Number(percent)} />
    </div>
  );
}
