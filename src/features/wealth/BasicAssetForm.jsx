import { useState } from "react";
import { CURRENCIES } from "../../constants";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { localDay } from "./calendar";
import { parsePaise } from "../../utils/amounts";
import { sanitizeInput } from "../../utils/security";

export default function BasicAssetForm({ typeId, onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const detailed = ["epf", "real_estate"].includes(typeId);
  const code = editData?.currency || CURRENCIES[0].code;
  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = sanitizeInput(data.get("name"));
    const amount = parsePaise(data.get("value"));
    if (!name) return setError("Enter an asset name.");
    if (!amount) return setError("Enter a positive value with up to two decimal places.");
    const details = {};
    if (detailed) {
      const paid = data.get("paid").trim();
      const cost = paid ? parsePaise(paid) : null;
      if (paid && (cost === null || parsePaise(cost / 100) !== cost)) return setError("Check the amount paid.");
      details.invested = cost === null ? null : cost / 100;
      details.valuationDate = data.get("valuationDate");
      details.paidThrough = data.get("paidThrough");
      if (details.paidThrough && !paid) return setError("Enter the amount paid or clear its date.");
      if (details.valuationDate > localDay() || details.paidThrough > localDay()) return setError("Use dates through today.");
    }
    onSave({
      ...details,
      id: editData?.id ?? Date.now(), typeId, name, value: amount / 100,
      currency: data.get("currency"), notes: sanitizeInput(data.get("notes")),
    });
  }
  return (
    <form className="wt-form" onSubmit={save}>
      <TextField label="Name" name="name" required defaultValue={editData?.name} maxLength={255} />
      <div className="wt-form-row">
        <TextField label="Value" name="value" inputMode="decimal" required defaultValue={editData?.value} />
        <SelectField label="Currency" name="currency" defaultValue={code}>
          {!CURRENCIES.some(c => c.code === code) && <option>{code}</option>}
          {CURRENCIES.map(c => <option key={c.code}>{c.code}</option>)}
        </SelectField>
      </div>
      {detailed && <>
        <span className="wt-caption">{typeId === "epf"
          ? "Value is the current balance. Contributions are shown separately."
          : "Enter the current value and purchase cost of your share only."}</span>
        <TextField label="Valuation date" type="date" max={localDay()} name="valuationDate" defaultValue={editData?.valuationDate} />
        <TextField label={typeId === "epf" ? "Total contributed" : "Purchase cost"} name="paid" inputMode="decimal"
          defaultValue={editData?.invested ?? ""} />
        <TextField label={typeId === "epf" ? "Contributions through" : "Purchase date"} name="paidThrough"
          type="date" max={localDay()} defaultValue={editData?.paidThrough} />
      </>}
      <TextField label="Notes (optional)" name="notes" defaultValue={editData?.notes} maxLength={255} />
      {error && <span className="wt-loss" role="alert">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" onClick={onCancel}>{editData ? "Cancel" : "Back"}</Button>
        <Button type="submit">{editData ? "Save changes" : "Save asset"}</Button>
      </div>
    </form>
  );
}
