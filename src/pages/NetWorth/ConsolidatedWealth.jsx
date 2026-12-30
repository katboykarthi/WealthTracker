import { useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { display } from "../../features/accounts/book";
import { consolidatedWealth, rateError } from "../../features/wealth/consolidated";
import { valuationNotes } from "../../features/wealth/ValuationNotes";
import { useReferenceRates } from "../../features/wealth/useReferenceRates";

function RateDialog({ quote, day, onSave, onDismiss }) {
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = { rate: form.get("rate").trim(), date: form.get("date"), source: form.get("source").trim() };
    const message = rateError(next, day);
    if (message) return setError(message);
    onSave(next);
    onDismiss();
  }
  return (
    <Modal title="USD to INR exchange rate" onDismiss={onDismiss} actions={<>
      <Button variant="text" onClick={onDismiss}>Cancel</Button>
      <Button type="submit" form="portfolio-rate">Apply rate</Button>
    </>}>
      <form id="portfolio-rate" className="wt-form" onSubmit={submit}>
        <span>Enter the value of one US dollar in rupees. This estimate clears on reload or sign-out.</span>
        <TextField label="INR per USD" name="rate" inputMode="decimal" required defaultValue={quote?.rate} />
        <TextField label="Rate date" name="date" type="date" max={day} required defaultValue={quote?.date || day} />
        <TextField label="Rate source" name="source" maxLength={80} required defaultValue={quote?.automatic ? "" : quote?.source} />
        {error && <div role="alert">{error}</div>}
      </form>
    </Modal>
  );
}

function Totals({ row, combined }) {
  const money = value => value === null ? "Unavailable" : display(value, row.currency);
  return (
    <div className="wt-finance-preview">
      <div>{combined ? "Combined estimate in " + row.currency : row.currency + " balances"}</div>
      <div>Assets <span className="money">{money(row.assets)}</span></div>
      <div>Liabilities <span className="money">{money(row.debts)}</span></div>
      <div>Net worth <strong className="money">{money(row.net)}</strong></div>
    </div>
  );
}

function PortfolioGain({ performance: { cost, value, gain, total, covered } }) {
  const money = amount => amount === null ? "Unavailable" : display(amount, "INR");
  return <div className="wt-finance-preview">
    <div>Portfolio gain in INR</div>
    <div>Known cost <span className="money">{money(cost)}</span></div>
    <div>Current value <span className="money">{money(value)}</span></div>
    <div>Gain / loss <strong className="money">{money(gain)}{cost > 0 && gain !== null && " (" + (gain / cost * 100).toFixed(2) + "%)"}</strong></div>
    <span className="wt-caption">{covered} of {total} assets with known cost. The same rate applies to cost and value,
      excluding currency movements and realized sales.</span>
  </div>;
}

export default function ConsolidatedWealth({ holdings, loans, quote: manual, setQuote, day }) {
  const [editing, setEditing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const hasUSD = holdings.some(row => row.currency === "USD") || loans.some(row => row.currency === "USD");
  const rates = useReferenceRates(day, hasUSD && !manual && !cleared);
  const quote = manual || rates.value;
  const { inr, usd, excluded, combined, performance, error } = consolidatedWealth(holdings, loans, quote, day);
  if (!usd.count && !quote) return null;
  const notes = valuationNotes(usd);
  return (
    <section className="wt-finance-panel" aria-label="INR and USD net worth">
      <h2>INR and USD net worth</h2>
      <span className="wt-caption">Snapshots and the timeline include only INR assets and liabilities.</span>
      {excluded > 0 && <span>Excluded {excluded} {excluded === 1 ? "record" : "records"} in other currencies.</span>}
      <div className="wt-form-row">
        <Totals row={inr} />
        <Totals row={usd} />
      </div>
      {notes && <span className="wt-caption">USD · {notes}</span>}
      {quote && <span>1 USD = {quote.rate} INR · {quote.source} · {quote.date}
        {quote.date < day && <span className="wt-caption">Historical rate applied to today’s balances</span>}
      </span>}
      {error && <div role="alert">{error}</div>}
      {rates.loading && <span role="status">Checking the ECB rate via Frankfurter…</span>}
      {rates.failed && <span role="alert">Could not refresh USD/INR. {quote ? "Keeping the displayed rate." : "Enter a manual rate or retry."}</span>}
      {combined && <div className="wt-form-row" role="status">
        {combined.map(row => <Totals key={row.currency} row={row} combined />)}
      </div>}
      {performance && <PortfolioGain performance={performance} />}
      <div className="wt-form-actions">
        {quote && <Button variant="text" onClick={() => { setCleared(true); setQuote(null); }}>Clear rate</Button>}
        {!manual && <Button variant="text" disabled={rates.loading} onClick={() => {
          setCleared(false);
          rates.refresh();
        }}>Refresh rate</Button>}
        <Button variant="tonal" onClick={() => setEditing(true)}>
          {quote ? "Edit exchange rate" : "Set exchange rate"}
        </Button>
      </div>
      {editing && <RateDialog quote={quote} day={day} onSave={setQuote} onDismiss={() => setEditing(false)} />}
    </section>
  );
}
