import { useState } from "react";
import { LIABILITY_TYPES } from "../../constants";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { formatBalance } from "../../utils/formatting";
import { calcOutstanding, calcEndDate, recordedBalance } from "../../utils/liabilityCalc";
import { sanitizeInput } from "../../utils/security";
import { parsePaise } from "../../utils/amounts";

export default function LiabilityForm({ record, currency, onSave, onCancel }) {
  const [principal, setPrincipal] = useState(String(record?.principal ?? record?.value ?? ""));
  const [emi, setEmi] = useState(String(record?.emi ?? ""));
  const [startDate, setStart] = useState(record?.startDate || "");
  const [endDate, setEnd] = useState(record?.endDate || "");
  const [balance, setBalance] = useState(record ? String(recordedBalance(record)) : "");
  const [error, setError] = useState("");
  const estimate = calcOutstanding({ principal, emi, startDate });
  const projectedEnd = calcEndDate(principal, emi, startDate);
  const code = record?.currency || currency;
  const type = record?.type || (record ? "other" : LIABILITY_TYPES[0].id);

  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = sanitizeInput(data.get("name"));
    const selected = LIABILITY_TYPES.find(t => t.id === data.get("type"));
    const original = parsePaise(principal);
    const payment = parsePaise(emi || "0");
    const remaining = balance === "" ? null : parsePaise(balance);
    if (!name) return setError("Enter a loan name.");
    if (!original || payment === null || (balance !== "" && remaining === null)) {
      return setError("Enter a positive principal and valid amounts with up to two decimal places.");
    }
    if (endDate && startDate && endDate < startDate) return setError("End date must follow the start date.");
    const keepType = record && data.get("type") === type;
    onSave({
      ...record, id: record?.id ?? Date.now(), name, currency: code,
      type: keepType ? record.type ?? type : selected.id,
      label: keepType && record.label ? record.label : selected.label,
      icon: keepType && record.icon ? record.icon : selected.icon,
      principal: original / 100, emi: payment / 100, interest: Number(data.get("interest")),
      startDate, endDate: endDate || projectedEnd || "",
      value: remaining === null ? Math.max(0, Math.round(estimate * 100)) / 100 : remaining / 100,
    });
  }

  return (
    <form className="wt-form" onSubmit={save}>
      <TextField label="Loan name" name="name" required defaultValue={record?.name} maxLength={255} />
      <div className="wt-form-row">
        <SelectField label="Loan type" name="type" defaultValue={type}>
          {!LIABILITY_TYPES.some(t => t.id === type) && <option value={type}>{record?.label || type}</option>}
          {LIABILITY_TYPES.map(t => <option value={t.id} key={t.id}>{t.label}</option>)}
        </SelectField>
        <TextField label="Annual interest (%)" name="interest" type="number" min="0" step="any"
          defaultValue={record?.interest} placeholder="Optional" />
      </div>
      <div className="wt-form-row">
        <TextField label={"Principal (" + code + ")"} inputMode="decimal" required value={principal}
          onChange={event => setPrincipal(event.target.value)} />
        <TextField label={"Monthly EMI (" + code + ")"} inputMode="decimal" value={emi}
          onChange={event => setEmi(event.target.value)} placeholder="Optional" />
      </div>
      <div className="wt-form-row">
        <TextField label="Start date" type="date" value={startDate} onChange={event => setStart(event.target.value)} />
        <TextField label="End date" type="date" value={endDate} onChange={event => setEnd(event.target.value)}
          hint={!endDate && projectedEnd ? "Estimated end " + projectedEnd : undefined} />
      </div>
      <TextField label={"Outstanding balance (" + code + ")"} inputMode="decimal" value={balance}
        placeholder={formatBalance(estimate, code)} onChange={event => setBalance(event.target.value)}
        hint={"Leave blank to use " + formatBalance(estimate, code) +
          ". The estimate subtracts one EMI per elapsed calendar month and ignores interest. Enter your lender’s balance for an accurate net worth."} />
      {error && <span className="wt-loss" role="alert">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{record ? "Save changes" : "Save liability"}</Button>
      </div>
    </form>
  );
}
