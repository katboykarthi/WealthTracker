import { useState } from "react";
import { TextField } from "../../design-system/components/Controls";
import { ReconciliationSummary } from "./ReconciliationSummary";
import { checkBalance } from "../accounts/reconcile";
import { parsePaise } from "../../utils/amounts";

function balance(text) {
  const value = text.trim();
  const magnitude = parsePaise(value.replace(/^-/, ""));
  if (magnitude === null) return null;
  return value.startsWith("-") ? -magnitude : magnitude;
}

// Format the two fractional digits separately so a large total cannot lose
// its last paise when converted back to a floating point rupee value.
function rupees(minor) {
  const digits = String(Math.abs(minor)).padStart(3, "0");
  return (minor < 0 ? "−" : "") + "₹" + Number(digits.slice(0, -2)).toLocaleString("en-IN") + "." + digits.slice(-2);
}

function result(opening, closing, credit, debit) {
  if (!opening || !closing) return "Enter both balances to compare.";
  const start = balance(opening);
  const end = balance(closing);
  if (start === null || end === null) return "Enter amounts with up to two decimal places, without commas.";
  try {
    const { expected, difference, matches } = checkBalance(start, end, credit, debit);
    const message = matches ? "Selected entries match the closing balance of " + rupees(end) + "."
      : "Calculated closing balance " + rupees(expected) + ". Statement is " + rupees(Math.abs(difference)) +
        (difference > 0 ? " higher." : " lower.");
    return <>
      <span>{message}</span>
      <ReconciliationSummary state={matches ? "match" : "mismatch"} openingLabel={rupees(start)}
        movementsLabel={rupees(credit - debit)} calculatedLabel={rupees(expected)}
        statementLabel={rupees(end)} differenceLabel={rupees(difference)} />
    </>;
  } catch {
    return "The selected amounts are too large to compare.";
  }
}

function decimal(minor) {
  if (!Number.isSafeInteger(minor)) return "";
  const digits = String(Math.abs(minor)).padStart(3, "0");
  return (minor < 0 ? "-" : "") + digits.slice(0, -2) + "." + digits.slice(-2);
}

export function RunningBalanceNotice({ check }) {
  if (!check) return null;
  if (check.state === "incomplete") return <span className="wt-mapping-note" role="status">
    Running balance check incomplete. {check.reason}</span>;
  const first = check.differences[0];
  if (first) return <div className="wt-mapping-note" role="alert">
    Running balance mismatch · {check.differences.length} {check.differences.length === 1 ? "difference" : "differences"}.
    {" "}{first.line === "closing" ? "Closing balance" : "Row " + first.line} expected {rupees(first.expected)},
    file shows {rupees(first.actual)}. Check the source and debit direction.
  </div>;
  return <div className="wt-mapping-note" role="status">
    Running balances agree · {check.checked} {check.checked === 1 ? "movement checked" : "movements checked"} across the file
    {" "}({check.newestFirst ? "newest first" : "oldest first"}).
    {check.openingMinor === undefined && " The first chronological movement needs an opening balance to verify."}
  </div>;
}

export function BalanceCheck({ credit, debit, omitted, check }) {
  const [opening, setOpening] = useState(() => decimal(check?.openingMinor));
  const [closing, setClosing] = useState(() => decimal(check?.closingMinor));
  return (
    <details className="wt-balance-check">
      <summary>Check statement balances</summary>
      <div className="wt-form">
        <span className="wt-caption">Optional. Compare the opening balance plus selected credits minus selected debits
          with the statement closing balance. These balances stay in this review and do not change your accounts.</span>
        <div className="wt-form-row">
          <TextField label="Opening balance (INR)" value={opening} onChange={e => setOpening(e.target.value)} />
          <TextField label="Closing balance (INR)" value={closing} onChange={e => setClosing(e.target.value)} />
        </div>
        <div role="status">
          {result(opening, closing, credit, debit)}
          {omitted > 0 && <span className="wt-caption">{omitted} {omitted === 1 ? "row is" : "rows are"} excluded.
            Check skipped and invalid entries before relying on this comparison.</span>}
        </div>
      </div>
    </details>
  );
}
