import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { Checkbox } from "../../design-system/components/Checkbox";
import { display } from "../accounts/book";

export function downloadReport(report, filename) {
  downloadFile(new Blob([JSON.stringify(report)], { type: "application/json" }), filename);
}

export function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function ReportExport({ month, currency, income, expense, net, limit }) {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const fields = [income, expense, net];
  const [incomeMinor, expenseMinor, netMinor] = fields.map(value => Math.round(value * 100));
  if (fields.some(value => !Number.isFinite(value)) || incomeMinor - expenseMinor !== netMinor) return null;
  function close() {
    setOpen(false);
    setConsent(false);
  }
  function download() {
    if (!consent) return;
    const report = { format: "wealthtracker-month-v1", month, currency, scale: 2, incomeMinor,
      expenseMinor, netMinor, budgetMinor: limit || null };
    downloadReport(report, "wealthtracker-month-" + month + "-" + currency + ".json");
    close();
  }
  return <>
    <Button variant="tonal" icon="timeline" onClick={() => setOpen(true)}>Review report export</Button>
    {open && <Modal title="Monthly report" onDismiss={close}>
      <div className="wt-form">
        <strong>{month} · {currency}</strong>
        <div className="wt-finance-preview">
          <div>Income <strong>{display(incomeMinor, currency)}</strong></div>
          <div>Net spending <strong>{display(expenseMinor || 0, currency)}</strong></div>
          <div>Net cash flow <strong>{display(netMinor || 0, currency)}</strong></div>
          <div>Budget <strong>{limit ? display(limit, currency) : "None"}</strong></div>
        </div>
        <span>This local JSON file includes only the totals above, month and currency. The optional MCP and AI tools
          can read it. Anyone with the file can see these figures, including providers used by an AI client you connect.</span>
        <Checkbox checked={consent} onChange={setConsent}>I want to export these private totals.</Checkbox>
        <Button disabled={!consent} onClick={download}>Download monthly report</Button>
      </div>
    </Modal>}
  </>;
}
