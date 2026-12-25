import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { Records } from "../../design-system/components/Records";
import { display } from "../accounts/book";
import { runningBalances } from "./runningBalances";
import { BalanceCheck, RunningBalanceNotice } from "./BalanceCheck";
import UploadPreview from "./UploadPreview";

function category(row) {
  if (row.error) return row.error;
  if (/\b(settlement|obligation|trade|contract note)\b/i.test(row.name)) return "Settlement";
  if (/\b(fees?|charges?|brokerage|gst|stt)\b/i.test(row.name)) return "Fees or taxes";
  if (row.minor > 0 && /\b(deposit|pay in|payin|funds received)\b/i.test(row.name)) return "Deposit";
  if (row.minor < 0 && /\b(withdrawal|pay out|payout)\b/i.test(row.name)) return "Withdrawal";
  return "Other";
}

export default function LedgerReview({ rows, onDismiss }) {
  const check = runningBalances(rows);
  const valid = rows.filter(row => !row.error);
  const dates = valid.map(row => row.date).sort();
  const debit = valid.reduce((sum, row) => sum + Math.max(0, -row.minor), 0);
  const credit = valid.reduce((sum, row) => sum + Math.max(0, row.minor), 0);
  return <Modal wide="table" title="Review broker ledger" onDismiss={onDismiss}
    actions={<Button onClick={onDismiss}>Done</Button>}>
    <div className="wt-form">
      <UploadPreview reportType="broker_ledger" institution="Angel One"
        dateRange={dates.length ? dates[0] + " – " + dates[dates.length - 1] : ""}
        notice="Review only. Labels are estimates. Totals include all valid lines, including repeated movements. Nothing is posted to accounts or holdings." />
      <RunningBalanceNotice check={check} />
      <div>{valid.length} valid · {rows.length - valid.length} unavailable</div>
      {Number.isSafeInteger(credit) && Number.isSafeInteger(debit) ? <>
        <div>Credits {display(credit, "INR")} · Debits {display(debit, "INR")}</div>
        <BalanceCheck {...{ credit, debit, check }} omitted={rows.length - valid.length} />
      </> : <p role="alert">Totals exceed the comparison limit.</p>}
      <Records label="Ledger movements" rows={rows} rowKey={row => row.line} columns={[
        { label: "Line", render: row => row.line },
        { label: "Date", render: row => row.date || "—" },
        { label: "Description", render: row => row.name },
        { label: "Review", render: category },
        ...(check ? [{ label: "Balance", numeric: true,
          render: row => Number.isSafeInteger(row.balanceMinor) ? display(row.balanceMinor, "INR") : "—" }] : []),
        { label: "Movement", numeric: true, render: row => row.error ? "—" : display(row.minor, "INR") },
      ]} />
    </div>
  </Modal>;
}
