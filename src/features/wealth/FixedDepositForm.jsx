import { useState } from "react";
import { Switch, TextField } from "../../design-system/components/Controls";
import { parsePaise } from "../../utils/amounts";
import { formatBalance } from "../../utils/formatting";
import { sanitizeInput } from "../../utils/security";
import { decimal, moneyFields, storedDecimal } from "./amounts";
import { depositEstimate, projectedDeposit } from "./deposits";
import { localDay } from "./calendar";
import { InvestmentForm, NumericField, Notes } from "./InvestmentForm";

export default function FixedDepositForm({ onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const [bankName, setBankName] = useState(editData?.bankName || editData?.name?.replace(/ FD$/, "") || "");
  const [principal, setPrincipal] = useState(String(editData?.principal ?? editData?.invested ?? ""));
  const [rate, setRate] = useState(String(editData?.rate ?? ""));
  const [tenureMonths, setTenureMonths] = useState(String(editData?.tenureMonths || ""));
  const [startDate, setStartDate] = useState(editData?.startDate || "");
  const [notes, setNotes] = useState(editData?.notes || "");
  const [manual, setManual] = useState(() => Boolean(editData && !projectedDeposit(editData, localDay())));
  const [balance, setBalance] = useState(String(editData?.value ?? ""));
  const currency = editData?.currency || "INR";
  const unit = currency === "INR" ? "₹" : currency;
  const today = localDay();
  const terms = { principal, rate: rate || "0", startDate, tenureMonths };
  const complete = Boolean(tenureMonths && startDate);
  const estimate = complete ? depositEstimate(terms, today) : null;
  const maturity = estimate || (!startDate && tenureMonths
    ? depositEstimate({ ...terms, startDate: today }, today) : null);
  const basis = parsePaise(principal);
  const amount = manual ? parsePaise(balance) : estimate ? parsePaise(estimate.value) : complete ? null : basis;

  function save() {
    const name = sanitizeInput(bankName);
    const annual = decimal(terms.rate);
    const duration = decimal(tenureMonths || "0");
    if (!name || (!basis && (!manual || principal))) {
      return setError("Enter a bank name and positive principal with up to two decimal places, or use a recorded balance.");
    }
    if (!annual || !duration?.isInteger() || (tenureMonths && !maturity) || amount == null) {
      return setError("Check the term, rate and balance. Use whole months and amounts with up to two decimal places.");
    }
    onSave({
      id: editData?.id ?? Date.now(), typeId: "fd", name: name + " FD", bankName: name,
      principal: basis == null ? null : basis / 100, rate: storedDecimal(annual), tenureMonths: duration.toNumber(),
      startDate, maturityDate: estimate?.maturityDate || "", maturityAmount: maturity?.maturityAmount ?? null,
      valuationMode: !manual && estimate ? "quarterly" : "recorded",
      ...moneyFields(amount, !manual && estimate?.state === "scheduled" ? null : basis),
      currency, notes: sanitizeInput(notes),
    });
  }

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <TextField label="Bank or institution" required value={bankName} maxLength={250}
        onChange={e => setBankName(e.target.value)} />
      <div className="wt-form-row">
        <NumericField label={"Principal (" + unit + ")"} value={principal} set={setPrincipal} required={!manual} />
        <NumericField label="Annual interest (%)" value={rate} set={setRate} />
      </div>
      <div className="wt-form-row">
        <NumericField label="Tenure (months)" value={tenureMonths} set={setTenureMonths} min="1" step="1" />
        <TextField label="Start date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
      </div>
      <Switch label="Use recorded balance" description="Use the balance from your bank in place of an estimate."
        checked={manual} onChange={setManual} />
      {manual && <>
        <NumericField label={"Recorded balance (" + unit + ")"} value={balance} set={setBalance} required />
        <span className="wt-caption">Leave principal blank if the original cost is unknown.</span>
      </>}
      {basis > 0 && (
        <div className="wt-finance-preview money">
          <div>Maturity date <strong>{estimate?.maturityDate || "—"}</strong></div>
          <div>Current value <strong>{formatBalance(amount == null ? null : amount / 100, currency)}</strong></div>
          <div>Estimated maturity <strong>{formatBalance(maturity?.maturityAmount, currency)}</strong></div>
          <span className="wt-caption">Quarterly compounding before tax. Estimates start on the opening date and stop at maturity.</span>
          {!manual && !complete && <span className="wt-caption">Without a start date and term, current value stays at principal.</span>}
        </div>
      )}
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}
