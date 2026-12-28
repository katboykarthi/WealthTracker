import { useMemo, useState } from "react";
import { LIABILITY_TYPES } from "../../constants";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { formatBalance } from "../../utils/formatting";
import { recordedBalance } from "../../utils/liabilityCalc";
import { paymentSchedule } from "./amortization";
import { storedRates } from "./loanRates";
import { reconcileLoan } from "./payments";
import { decimal, storedDecimal } from "./amounts";
import { LoanPreview } from "./LoanSchedule";
import { sanitizeInput } from "../../utils/security";
import { parsePaise } from "../../utils/amounts";

export default function LiabilityForm({ record, currency, day, onSave, onCancel }) {
  const [principal, setPrincipal] = useState(String(record?.principal ?? record?.value ?? ""));
  const [emi, setEmi] = useState(String(record?.emi ?? ""));
  const [startDate, setStart] = useState(record?.startDate || "");
  const [firstEmi, setFirstEmi] = useState(record?.firstEmiDate || "");
  const [dates, setDates] = useState(record?.subsequentEmiDates ?? []);
  const [interest, setInterest] = useState(String(record?.interest ?? ""));
  const [changes, setChanges] = useState(record?.rateChanges ?? []);
  const datedRates = changes[0]?.date !== undefined;
  function updateChange(index, patch) {
    setChanges(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  }
  const [endDate, setEnd] = useState(record?.endDateEstimated ? "" : record?.endDate || "");
  const [balance, setBalance] = useState(String(recordedBalance(record) ?? ""));
  const [error, setError] = useState("");
  const schedule = useMemo(() => principal && Number(emi) > 0 && startDate
    ? paymentSchedule({ principal, emi, interest, startDate, firstEmiDate: firstEmi || undefined,
      subsequentEmiDates: dates.length ? dates : undefined,
      rateChanges: changes.length ? changes : undefined }, day)
    : null, [principal, emi, interest, startDate, firstEmi, dates, changes, day]);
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
    if (firstEmi && endDate && firstEmi > endDate) return setError("First EMI must be on or before the end date.");
    if (dates.length && !firstEmi) return setError("Enter the first EMI date or remove the later dates.");
    if (endDate && dates.at(-1) > endDate) return setError("Enter EMI dates on or before the end date.");
    if ((firstEmi || changes.length) && !schedule?.rows) return setError(schedule?.error || "Enter the start date and EMI.");
    if (changes.length && changes.at(-1).month > schedule.endDate.slice(0, 7)) {
      return setError("Remove rate changes after the estimated final payment.");
    }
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
    if (changes.length) updated.rateChanges = storedRates(startDate, changes);
    else delete updated.rateChanges;
    if (firstEmi) updated.firstEmiDate = firstEmi;
    else delete updated.firstEmiDate;
    if (dates.length) updated.subsequentEmiDates = dates;
    else delete updated.subsequentEmiDates;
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
      <TextField label="First EMI date" aria-label="First EMI date" type="date" value={firstEmi} onChange={event => setFirstEmi(event.target.value)}
        hint="Leave blank for monthly payments starting one month after opening. Enter dates to use actual days over 365 through the last date entered. Update all devices before using this option." />
      {(firstEmi || dates.length > 0) && <>
        <span className="wt-caption">List every consecutive payment in order. No payment is assumed between dates.
          Monthly payments resume one month after the last date.</span>
        {dates.map((date, i) => <div className="wt-form-row" key={i}>
          <TextField label={"EMI " + (i + 2) + " date"} type="date" required value={date}
            onChange={event => setDates(dates.map((value, index) => i === index ? event.target.value : value))} />
          <Button variant="text" type="button" aria-label={"Remove EMI " + (i + 2) + " date"}
            onClick={() => setDates(dates.filter((_, index) => index !== i))}>Remove</Button>
        </div>)}
        <Button type="button" variant="tonal" disabled={!firstEmi || dates.length >= 1199}
          onClick={() => setDates([...dates, ""])}>Add next EMI date</Button>
      </>}
      {changes.length > 0 && <span className="wt-caption">Annual interest above is the starting rate. {datedRates
        ? "A new rate starts on its effective date. A change on a payment date applies to the next period. Rates are weighted by days before rounding each EMI's interest."
        : "Each new rate applies to the full period ending in the selected EMI month."}
        {" "}Enter changes in order. Remove all changes to switch timing. Update all devices before saving.</span>}
      {changes.map((row, i) => <div key={i} className="wt-form-row">
        {datedRates ? <TextField label={"Rate effective date " + (i + 1)} type="date" required value={row.date}
          onChange={event => updateChange(i, { date: event.target.value })} />
          : <TextField label={"First EMI month " + (i + 1)} type="month" required value={row.month}
            onChange={event => updateChange(i, { month: event.target.value })} />}
        <TextField label={"New annual rate (%) " + (i + 1)} type="number" required min="0" step="any" value={row.rate}
          onChange={event => updateChange(i, { rate: event.target.value })} />
        <Button type="button" variant="text" aria-label={"Remove rate change " + (i + 1)}
          onClick={() => setChanges(changes.filter((_, index) => index !== i))}>Remove</Button>
      </div>)}
      {!datedRates && <Button type="button" variant="tonal" disabled={changes.length >= 1200}
        onClick={() => setChanges([...changes, { month: "", rate: "" }])}>Add rate change by EMI month</Button>}
      {(!changes.length || datedRates) && <Button type="button" variant="tonal" disabled={changes.length >= 1200}
        onClick={() => setChanges([...changes, { date: "", rate: "" }])}>Add rate change by date</Button>}
      {schedule?.error && <span className="wt-loss" role="status">{schedule.error}
        {!changes.length && !firstEmi && !dates.length && " You can still save a lender balance."}</span>}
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
