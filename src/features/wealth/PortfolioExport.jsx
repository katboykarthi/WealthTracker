import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import { display } from "../accounts/book";
import { downloadReport } from "../money/ReportExport";

export default function PortfolioExport({ report, close }) {
  const [consent, setConsent] = useState(false);
  const money = value => display(value, report.currency);
  function download() {
    if (!consent) return;
    downloadReport(report, "wealthtracker-portfolio-" + report.day + "-" + report.currency + ".json");
    close();
  }
  return <Modal title="Portfolio report" onDismiss={close} actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button disabled={!consent} onClick={download}>Download portfolio</Button>
  </>}>
    <div className="wt-form">
      <strong>{report.day} · {report.currency} · {report.holdings} {report.holdings === 1 ? "holding" : "holdings"}</strong>
      <div className="wt-finance-preview">
        <div>Current value <strong>{money(report.totalMinor)}</strong></div>
        <div>Holdings with known cost <span>{report.covered} of {report.holdings}</span></div>
        <div>Value with known cost <span>{money(report.coveredMinor)}</span></div>
        <div>Known cost <span>{money(report.costMinor)}</span></div>
        <div>Unrealized gain / loss <span>{report.covered ? money(report.gainMinor) : "Unknown"}</span></div>
        <div>Stocks with trade history <span>{report.trackedStocks}</span></div>
        <div>Realized on recorded sales <span>{money(report.realizedMinor)}</span></div>
        <div>Prices to review <span>{report.reviewCount}</span></div>
        <div>Estimated values <span>{report.estimatedCount}</span></div>
      </div>
      <span className="wt-caption">This JSON file contains only these totals, counts, date and currency.
        Anyone with the file can read them, including any MCP client you connect.</span>
      <Checkbox checked={consent} onChange={setConsent}>Export these private portfolio totals.</Checkbox>
    </div>
  </Modal>;
}
