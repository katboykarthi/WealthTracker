import { Modal } from "../../design-system/components/Modal";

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

export default function StockReturnsDialog({ report, close }) {
  return <Modal title="Stock performance" onDismiss={close}>
    <div className="wt-form">
      <strong>{report.currency} · {report.day} · {report.included} of {report.rows.length} included</strong>
      {report.included > 0 && report.rows.length > 1 && <Returns title="Combined stocks" result={report} />}
      <span className="wt-caption">XIRR uses dated purchases and sales after fees, plus today’s value of open shares.
        CAGR appears for two net cash flow dates. Dividends and interest are tracked separately.
        Short periods can exaggerate annualized returns.</span>
      {report.rows.map((row, index) => <Returns title={row.name} result={row} key={index} />)}
    </div>
  </Modal>;
}
