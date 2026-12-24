import { useMemo, useState } from "react";
import { LIABILITY_TYPES } from "../../constants";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { formatBalance } from "../../utils/formatting";
import { recordedBalance } from "../../utils/liabilityCalc";
import { paymentSchedule } from "./amortization";
import { reconcileLoan } from "./payments";
import { decimal, storedDecimal } from "./amounts";
import { LoanPreview } from "./LoanSchedule";
import { sanitizeInput } from "../../utils/security";
import { parsePaise } from "../../utils/amounts";

export default function LiabilityForm({ record, currency, day, onSave, onCancel }) {
  const [principal, setPrincipal] = useState(String(record?.principal ?? record?.value ?? ""));
  const [emi, setEmi] = useState(String(record?.emi ?? ""));
  const [startDate, setStart] = useState(record?.startDate || "");
  const [interest, setInterest] = useState(String(record?.interest ?? ""));
  const [endDate, setEnd] = useState(record?.endDateEstimated ? "" : record?.endDate || "");
  const [balance, setBalance] = useState(String(recordedBalance(record) ?? ""));
  const [error, setError] = useState("");
  const schedule = useMemo(() => principal && Number(emi) > 0 && startDate
    ? paymentSchedule({ principal, emi, interest, startDate }, day) : null, [principal, emi, interest, startDate, day]);
  const estimate = schedule ? schedule.outstanding : recordedBalance({ principal });
  const code = record?.currency || currency;
  const type = record?.type || (record ? "other" : LIABILITY_TYPES[0].id);

  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = sanitizeInput(data.get("name"));
    const selected = LIABILITY_TYPES.find(t => t.id === data.get("type"));
    const original = parsePaise(principal);
    const payment = parsePaise(emi || "0");
    const rate = decimal(interest || "0");
    const remaining = balance === "" ? null : parsePaise(balance);
    if (!name) return setError("Enter a loan name.");
    if (!rate) return setError("Enter a valid nonnegative annual rate.");
    if (!original || payment === null || (balance !== "" && remaining === null)) {
      return setError("Enter a positive principal and valid amounts with up to two decimal places.");
    }
    if (endDate && startDate && endDate < startDate) return setError("End date must follow the start date.");
    if (remaining === null && estimate == null) return setError("Enter the outstanding balance or correct the loan terms.");
    const keepType = record && data.get("type") === type;
    const updated = {
      ...(record ?? { id: Date.now() }), name, currency: code,
      type: keepType ? record.type ?? type : selected.id,
      label: keepType && record.label ? record.label : selected.label,
      icon: keepType && record.icon ? record.icon : selected.icon,
      principal: original / 100, emi: payment / 100, interest: storedDecimal(rate),
      startDate, endDate: endDate || schedule?.endDate || "",
      endDateEstimated: Boolean(!endDate && schedule?.endDate),
      value: remaining === null ? estimate : remaining / 100,
    };
    if (!record?.payments) return onSave(updated);
    try {
      onSave(reconcileLoan(record, updated, day, crypto.randomUUID()));
    } catch {
      setError("Check the saved payment history. The start date must precede or match every payment.");
    }
  }

  return (
    <form className="wt-form" onSubmit={save}>
      <TextField label="Loan name" name="name" required defaultValue={record?.name} maxLength={255} />
      <div className="wt-form-row">
        <SelectField label="Loan type" name="type" defaultValue={type}>
          {!LIABILITY_TYPES.some(t => t.id === type) && <option value={type}>{record?.label || type}</option>}
          {LIABILITY_TYPES.map(t => <option value={t.id} key={t.id}>{t.label}</option>)}
        </SelectField>
        <TextField label="Annual interest (%)" type="number" min="0" step="any"
          value={interest} onChange={event => setInterest(event.target.value)} placeholder="0 if blank" />
      </div>
      <div className="wt-form-row">
        <TextField label={"Principal (" + code + ")"} inputMode="decimal" required value={principal}
          onChange={event => setPrincipal(event.target.value)} />
        <TextField label={"Monthly EMI (" + code + ")"} inputMode="decimal" value={emi}
          onChange={event => setEmi(event.target.value)} placeholder="Optional" />
      </div>
      <div className="wt-form-row">
        <TextField label="Start date" type="date" value={startDate} onChange={event => setStart(event.target.value)} />
        <TextField label="End date" type="date" value={endDate} onChange={event => setEnd(event.target.value)} />
      </div>
      {schedule?.error && <span className="wt-loss" role="status">{schedule.error} You can still save a lender balance.</span>}
      {schedule?.rows && <LoanPreview schedule={schedule} currency={code} />}
      <TextField label={"Outstanding balance (" + code + ")"} inputMode="decimal" value={balance}
        placeholder={formatBalance(estimate, code)} onChange={event => setBalance(event.target.value)}
        hint={estimate == null ? "Enter your lender’s balance." : "Leave blank to save " + formatBalance(estimate, code) +
          (schedule ? " from the estimate." : " from the principal.") + " Net worth uses the saved amount until you update it."} />
      {record?.payments?.length > 0 && <span className="wt-caption">Changing this balance records a reconciliation in loan activity.</span>}
      {error && <span className="wt-loss" role="alert">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{record ? "Save changes" : "Save liability"}</Button>
      </div>
    </form>
  );
}
