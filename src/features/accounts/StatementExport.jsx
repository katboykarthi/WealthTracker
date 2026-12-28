import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import { downloadFile, downloadReport } from "../money/ReportExport";
import { statementCsv } from "./statementCsv";
import { display } from "./book";

export default function StatementExport({ report, close }) {
  const [format, setFormat] = useState("json");
  const [consent, setConsent] = useState(false);
  function download() {
    if (!consent) return;
    const filename = "wealthtracker-statement-" + report.month + "-" + report.currency + "." + format;
    if (format === "csv") downloadFile(new Blob([statementCsv(report)], { type: "text/csv;charset=utf-8" }), filename);
    else downloadReport(report, filename);
    close();
  }
  return <Modal title="Account statement" onDismiss={close} actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button disabled={!consent} onClick={download}>Download statement</Button>
  </>}>
    <div className="wt-form">
      <strong>{report.account} / {report.month}</strong>
      <div className="wt-finance-preview">
        <div>Transactions<strong>{report.transactions.length}</strong></div>
        <div>Opening balance<strong>{display(report.openingMinor, report.currency)}</strong></div>
        <div>Closing balance<strong>{display(report.closingMinor, report.currency)}</strong></div>
      </div>
      <SelectField label="Statement format" value={format} onChange={e => setFormat(e.target.value)}>
        <option value="json">JSON</option>
        <option value="csv">CSV for spreadsheets</option>
      </SelectField>
      <span>This local file covers the full month, including transactions hidden by search.
        Anyone with the file can read account names, payment details, references, notes and running balances.</span>
      <Checkbox checked={consent} onChange={setConsent}>Include private transaction details</Checkbox>
    </div>
  </Modal>;
}
