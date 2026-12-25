import { useState } from "react";
import { Modal } from "../../design-system/components/Modal";
import { Button, Switch } from "../../design-system/components/Controls";
import { localDay } from "./calendar";
import { combinedStockPerformance, stockPerformance } from "./performance";
import { useReferenceRates } from "./useReferenceRates";

function percent(rate) {
  if (rate == null) return "—";
  const value = Math.abs(rate) < 0.00005 ? 0 : rate * 100;
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
}

function Returns({ result, title }) {
  return <div className="wt-finance-preview">
    <div><h3>{title}</h3></div>
    {result.reason ? <span className="wt-caption">{result.reason}</span> : <>
      <span className="wt-caption">{result.start} → {result.end}{result.short && " · Less than a year"}</span>
      <div>Annualized XIRR <strong>{percent(result.xirr)}</strong></div>
      {result.cagr != null && <div>CAGR <span>{percent(result.cagr)}</span></div>}
    </>}
    {result.priceDay && <span className="wt-caption">Price dated {result.priceDay}</span>}
  </div>;
}

function DividendOption({ report, checked, onChange }) {
  if (!report.totalDividends) return null;
  return <>
    <Switch label="Include linked dividends" checked={checked} onChange={onChange}
      description={report.dividends + " of " + report.totalDividends + " dividend payments included"} />
    {checked && report.dividends < report.totalDividends && <span className="wt-caption">
      Check payment dates and stock links in Income. Only valid payments for included stocks count.
    </span>}
  </>;
}

export function CombinedReturnsDialog({ holdings, incomes, close }) {
  const [include, setInclude] = useState(true);
  const day = localDay();
  const rates = useReferenceRates(day, true, true);
  const report = rates.value && combinedStockPerformance(holdings, rates.value, day, incomes, include);
  return <Modal title="Combined stock returns" onDismiss={close}>
    <div className="wt-form">
      <span>Each day’s net USD cash flow is converted to INR at the ECB rate for that date or up to seven days earlier.
        Manual net worth rates do not apply.</span>
      {rates.loading && <span role="status">Loading USD/INR history from Frankfurter…</span>}
      {rates.failed && <div role="alert">Rate history unavailable. Single-currency performance is still available.</div>}
      {report && <>
        <strong>{report.included} of {report.rows.length} INR and USD stocks included</strong>
        <DividendOption report={report} checked={include} onChange={setInclude} />
        <Returns title="Stock returns in INR" result={report} />
        {report.rows.filter(row => !row.flows).map((row, index) =>
          <span className="wt-caption" key={index}>{row.name} · {row.reason}</span>)}
        <span className="wt-caption">Includes purchases and sales after fees and today’s value of open shares.
          Interest is excluded. CAGR requires two net cash flow dates. Short periods can exaggerate returns.</span>
        {report.quotes?.length > 0 && <details>
          <summary>ECB rates via Frankfurter ({report.quotes.length})</summary>
          <div className="wt-finance-preview">
            {report.quotes.map(q => <div key={q.date}>
              <span>{q.date}{q.date !== q.asOf && " (rate from " + q.asOf + ")"}</span>
              <strong>{q.rate} INR/USD</strong>
            </div>)}
          </div>
        </details>}
      </>}
      {(rates.failed || report?.missingRate) && <Button variant="tonal" onClick={rates.refresh}>Retry rates</Button>}
    </div>
  </Modal>;
}

export default function StockReturnsDialog({ holdings, currency, incomes, close }) {
  const [include, setInclude] = useState(true);
  const report = stockPerformance(holdings, currency, localDay(), incomes, include);
  return <Modal title="Stock performance" onDismiss={close}>
    <div className="wt-form">
      <strong>{report.currency} · {report.day} · {report.included} of {report.rows.length} included</strong>
      <DividendOption report={report} checked={include} onChange={setInclude} />
      {report.included > 0 && report.rows.length > 1 && <Returns title="Combined stocks" result={report} />}
      <span className="wt-caption">XIRR uses dated purchases and sales after fees, plus today’s value of open shares.
        CAGR appears for two net cash flow dates. Link dividends in Income. Interest is excluded.
        Short periods can exaggerate annualized returns.</span>
      {report.rows.map((row, index) => <Returns title={row.name + (row.dividends ? " · " + row.dividends +
        (row.dividends === 1 ? " dividend" : " dividends") : "")} result={row} key={index} />)}
    </div>
  </Modal>;
}
