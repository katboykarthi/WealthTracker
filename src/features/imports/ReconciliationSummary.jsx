import { useId } from "react";
import Icon from "../../design-system/Icon";
import "./upload-preview.css";

const STATES = {
  match: { label: "Balances match", icon: "check", tone: "success" },
  mismatch: { label: "Difference found", icon: "close", tone: "error" },
  incomplete: { label: "Incomplete check", icon: "calendar", tone: "warning" },
};

// Presentation only: never computes adjustments or modifies account balances.
export function ReconciliationSummary({
  title = "Statement reconciliation",
  state = "incomplete",
  openingLabel = "—",
  movementsLabel = "—",
  calculatedLabel = "—",
  statementLabel = "—",
  differenceLabel = "—",
  warnings = [],
}) {
  const headingId = useId();
  const resolved = Object.hasOwn(STATES, state) ? state : "incomplete";
  const meta = STATES[resolved];

  return (
    <section className="wt-recon-summary" aria-labelledby={headingId} data-state={resolved}>
      <div className="wt-recon-header">
        <h3 id={headingId}>{title}</h3>
        <span className="wt-status-pill" data-tone={meta.tone} role="status">
          <Icon name={meta.icon} size={16} />
          <span>{meta.label}</span>
        </span>
      </div>
      <dl className="wt-recon-rows">
        <div><dt>Opening balance</dt><dd className="money" dir="ltr">{openingLabel}</dd></div>
        <div><dt>Net movements</dt><dd className="money" dir="ltr">{movementsLabel}</dd></div>
        <div><dt>Calculated closing</dt><dd className="money" dir="ltr">{calculatedLabel}</dd></div>
        <div><dt>Statement closing</dt><dd className="money" dir="ltr">{statementLabel}</dd></div>
      </dl>
      <div className="wt-recon-diff" data-state={resolved}>
        <span>Difference</span>
        <strong className="money" dir="ltr">{differenceLabel}</strong>
      </div>
      {resolved === "mismatch" && (
        <p className="wt-upload-note" role="status">
          No automatic adjustment will be created. Check skipped, duplicate or overlapping rows before confirming.
        </p>
      )}
      {warnings.map((warning, index) => (
        <p key={index} className="wt-upload-note" role="status">{warning}</p>
      ))}
    </section>
  );
}

export default ReconciliationSummary;
