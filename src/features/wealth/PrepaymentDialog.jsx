import { useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { display } from "../accounts/book";
import { comparePrepayment } from "./prepayment";

export default function PrepaymentDialog({ loan, day, close }) {
  const [result, setResult] = useState(null);
  const [invalid, setInvalid] = useState(false);
  const unit = loan.currency || "INR";
  const upcoming = [loan.firstEmiDate, ...(loan.subsequentEmiDates ?? [])].filter(date => date > day);
  const money = value => display(value, unit);
  function calculate(event) {
    event.preventDefault();
    setInvalid(false);
    try {
      setResult(comparePrepayment(loan, Object.fromEntries(new FormData(event.currentTarget)), day));
    } catch {
      setInvalid(true);
    }
  }
  function option(title, row) {
    return <div className="wt-finance-preview">
      <strong>{title}</strong>
      <div>Monthly EMI <strong>{money(row.emi)}</strong></div>
      <div>Payments left <strong>{row.months}</strong></div>
      <div>Future interest <strong>{money(row.interest)}</strong></div>
      <div>Interest avoided <strong>{money(row.avoided)}</strong></div>
      <div>Saving after fees and tax <strong>{money(row.net)}</strong></div>
    </div>;
  }
  return <Modal title="Compare prepayment" onDismiss={close} contentLabel="Prepayment estimate" wide>
    <form className="wt-form" onSubmit={calculate} onChange={() => { setInvalid(false); setResult(null); }}>
      <strong>{loan.name} · {unit} {loan.value ?? loan.principal} outstanding · {loan.rateChanges && "Starting at "}{loan.interest}% per year</strong>
      {loan.rateChanges && <span>{loan.rateChanges[0].date
        ? "Annual rates by effective date, weighted by calendar days. "
        : "Annual rates by EMI month. "}{loan.rateChanges.map(row => (row.date ?? row.month) + " · " + row.rate + "%").join(", ")}</span>}
      <span className="wt-caption">Estimate only. Assumes a payment today. {upcoming.length
        ? "Next EMI on " + upcoming[0] + ". Future interest uses actual days over 365 from today through " +
          upcoming.at(-1) + ", excluding accrued interest. Later EMIs use the annual rate divided by 12."
        : "The next EMI is in one month. Each EMI uses the applicable annual rate divided by 12."}
        {" "}Enter fees and taxes as amounts paid upfront.
        Comparing does not change this loan.</span>
      <TextField label="Extra principal" inputMode="decimal" name="principal" required />
      <div className="wt-form-row">
        <TextField label="Prepayment fee" inputMode="decimal" name="fee" placeholder="0.00" />
        <TextField label="Tax on fee" inputMode="decimal" name="tax" placeholder="0.00" />
      </div>
      <Button type="submit">Calculate savings</Button>
      {invalid && <span role="alert" className="wt-loss">Enter a positive prepayment up to the outstanding balance.
        Check the rate and that the EMI pays off the balance within 1,200 months.</span>}
      {result && <section className="wt-form" role="status">
        <div className="wt-finance-preview">
          <div>Upfront payment <strong>{money(result.upfront)}</strong></div>
          <div>Remaining principal <strong>{money(result.remaining)}</strong></div>
          <div>Without prepayment <strong>{result.baseline.months} payments · {money(result.baseline.interest)} interest</strong></div>
        </div>
        <div className="wt-form-row">
          {option(result.remaining ? "Keep current EMI" : "Settle in full", result.keepPayment)}
          {result.reducePayment && option("Lowest EMI within original term", result.reducePayment)}
        </div>
      </section>}
    </form>
  </Modal>;
}
