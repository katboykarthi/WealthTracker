import Icon from "../Icon";
import { useTheme } from "../theme/ThemeProvider";
import { ConnectedGroup, Progress } from "./Controls";
import { FinancialRow } from "./FinancialRow";
import "./finance.css";

export function FinancePage({ title, action, tabs, hideTitle = false, className = "", children }) {
  return (
    <div className={"wt-finance" + (className ? " " + className : "")}>
      {tabs}
      {hideTitle ? (
        <>
          <h1 className="wt-sr-only">{title}</h1>
          {action && <header>{action}</header>}
        </>
      ) : (
        <header><h1>{title}</h1>{action}</header>
      )}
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

export function EmptyState({ icon, title, children, compact = false }) {
  if (compact) return <p className="wt-empty-compact">{children}</p>;
  return (
    <div className="wt-empty">
      <span className="wt-leading"><Icon name={icon} /></span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Meter({ label, percent, suffix = "%", milestones = false, hidden }) {
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const masked = hidden ?? privacyBlur;
  const display = typeof percent === "string" ? percent.trim() : percent;
  const raw = typeof display === "string" && display !== "" ? Number(display) : display;
  const valid = Number.isFinite(raw);
  return (
    <div className="wt-meter">
      <span className="tabular-nums">{valid ? display + suffix : "—"}</span>
      <Progress label={label} value={valid ? raw : 0} hidden={masked} milestones={milestones} />
    </div>
  );
}
