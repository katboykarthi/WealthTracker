import { LoanMatchDialog } from "./LoanMatchDialog";
import { useEffect, useRef, useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { equal } from "../../services/database/equal";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { display } from "../accounts/book";
import { reviewPayment, validatePaymentHistory } from "./payments";

const labels = { payment: "Payment", prepayment: "Prepayment", charge: "Charge added to balance" };

export default function PaymentDialog({ loan, today, close, save, matching }) {
  const [review, setReview] = useState(null);
  const [kind, setKind] = useState("payment");
  const [error, setError] = useState("");
  const [repeat, setRepeat] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const warning = useRef(null);
  const [id] = useState(() => crypto.randomUUID());
  useEffect(() => {
    if (!repeat) return;
    warning.current?.focus({ preventScroll: true });
    warning.current?.scrollIntoView({ block: "center" });
  }, [repeat]);
  function resetReview() {
    setRepeat(null);
    setConfirmed(false);
    setError("");
  }
  const unit = loan.currency || "INR";
  let rows;
  try { rows = validatePaymentHistory(loan); } catch { rows = null; }
  function submit(event) {
    event.preventDefault();
    try {
      const input = { ...Object.fromEntries(new FormData(event.currentTarget)), kind, id };
      const result = reviewPayment(loan, input, today);
      if (result.repeat && (!confirmed || !equal(result.repeat, repeat))) {
        setError("");
        setConfirmed(false);
        setRepeat(result.repeat);
        return;
      }
      save(result.updated, loan);
      close();
    } catch {
      setError("Check the date, positive amounts, currency and available principal. Use up to two decimal places.");
    }
  }
  if (review) return <LoanMatchDialog loan={loan} payment={review.payment} reviewed={review.profile}
    save={matching.save} close={close} cancel={() => setReview(null)} />;
  return <Modal title="Loan activity" onDismiss={close} contentLabel="Loan activity details">
    {!rows ? <span role="alert">Payment history needs review.</span> : <form className="wt-form" onSubmit={submit}
      onChange={event => { if (event.target.type !== "checkbox") resetReview(); }}>
      <strong>{loan.name} · {unit} {loan.value ?? loan.principal} outstanding</strong>
      <SelectField label="Activity" value={kind} onChange={e => setKind(e.target.value)}>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <TextField label="Posting date" type="date" name="date" required min={loan.startDate || undefined} max={today} defaultValue={today} />
      {kind !== "charge" && <TextField label="Principal repaid" inputMode="decimal" name="principal" required />}
      {kind === "payment" && <TextField label="Interest paid" inputMode="decimal" name="interest" placeholder="0.00" />}
      <TextField label={kind === "charge" ? "Charge amount" : "Fee paid"} inputMode="decimal" name="fee" required={kind === "charge"} />
      <span className="wt-caption">Payments reduce the recorded balance by principal only. Unpaid charges increase it.
        This leaves the estimated schedule, accounts and expense reports unchanged.</span>
      {error && <span role="alert" className="wt-loss">{error}</span>}
      {repeat && <>
        <div className="wt-finance-preview" ref={warning} tabIndex={-1} role="alert">
          <span><strong>Possible duplicate {kind === "charge" ? "charge" : "payment"}</strong></span>
          <span>This loan already has the same amounts on {repeat.date}.</span>
          <div>Current balance <span>{display(repeat.before, unit)}</span></div>
          <div>If recorded again <span>{display(repeat.after, unit)}</span></div>
        </div>
        <Checkbox checked={confirmed} onChange={setConfirmed}>
          This is a separate {kind === "charge" ? "charge" : "payment"}
        </Checkbox>
      </>}
      <Button type="submit" disabled={Boolean(repeat) && !confirmed}>Record activity</Button>
      {rows.length > 0 && <h3>Posted activity</h3>}
      {rows.slice().reverse().map(row => <div key={row.id} className="wt-finance-preview">
        {row.kind === "balance" ? <div>{row.date} · Balance reconciliation</div> : <>
          <div>{row.date} · {labels[row.kind]}<strong>{display(row.principal + row.interest + row.fee, unit)}</strong></div>
          <span>Principal {display(row.principal, unit)} · Interest {display(row.interest, unit)} · Fees {display(row.fee, unit)}</span>
        </>}
        <span>Balance {display(row.before, unit)} → {display(row.after, unit)}</span>
        {matching && ["payment", "prepayment"].includes(row.kind) &&
          <Button variant="tonal" onClick={() => { resetReview(); setReview({ payment: row, profile: matching }); }}>
            {row.expenseKey ? "Unmatch expense" : "Match expense"}
          </Button>}
      </div>)}
    </form>}
  </Modal>;
}
