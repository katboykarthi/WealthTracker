import { useState } from "react";
import { Button, Progress, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { display } from "../accounts/book";
import { localDay } from "./calendar";
import { makePlan, monthlySchedule, monthlyValuation, plannedValue, setInstalment } from "./monthlyPlans";

const major = n => (n / 100).toFixed(2);
const title = type => type === "fd" ? "Recurring deposit" : "Mutual fund SIP";

export function PlanDialog({ asset, typeId, currency, save, close }) {
  const plan = asset?.monthlyPlan;
  const sip = typeId === "mutual_funds";
  const [form, setForm] = useState({
    typeId, name: asset?.name || "", currency: asset?.currency || currency, schemeCode: asset?.schemeCode || "",
    start: plan?.start || localDay(), months: String(plan?.months ?? 12),
    rate: plan?.rate ?? "", amount: plan ? major(plan.amountMinor) : "",
  });
  const [error, setError] = useState("");
  const field = key => ({ value: form[key], onChange: e => {
    setError("");
    setForm({ ...form, [key]: e.target.value });
  } });
  const money = value => value == null ? "Out of range" : display(value, form.currency);
  let preview;
  try {
    preview = plannedValue(makePlan(asset, { ...form, name: form.name || "Preview" }));
  } catch { /* Incomplete fields have no estimate. Validate on submit. */ }

  function submit(event) {
    event.preventDefault();
    try {
      const record = makePlan(asset, form);
      save(asset ? record : { ...record, id: crypto.randomUUID() });
    } catch (e) { setError(e.message); }
  }
  return <Modal title={title(typeId)} onDismiss={close} wide actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button type="submit" form="monthly-plan">Save plan</Button>
  </>}>
    <form id="monthly-plan" className="wt-form" onSubmit={submit}>
      <TextField label="Plan name" required maxLength={255} {...field("name")} />
      <div className="wt-form-row">
        <SelectField label="Plan currency" disabled={!!asset} {...field("currency")}>
          <option>INR</option><option>USD</option>
        </SelectField>
        <TextField label={"Monthly amount (" + form.currency + ")"} required inputMode="decimal" {...field("amount")} />
      </div>
      <div className="wt-form-row">
        <TextField label="First instalment" type="date" required disabled={!!plan?.payments.length} {...field("start")} />
        <TextField label="Number of months" type="number" min="1" max="600" required {...field("months")} />
      </div>
      <TextField label={sip ? "Assumed annual growth (%)" : "Annual interest (%)"} required inputMode="decimal" {...field("rate")} />
      {sip && form.currency === "INR" && <TextField label="Scheme code (optional)" inputMode="numeric"
        hint="Used for NAV lookup in Update prices." {...field("schemeCode")} />}
      {preview && <div className="wt-finance-preview">
        <div>Planned contributions <span>{money(preview.cost)}</span></div>
        <div>Estimate on {preview.end} <strong>{money(preview.value)}</strong></div>
      </div>}
      <span className="wt-caption">Assumes every monthly payment arrives on time, with {sip
        ? "constant annual growth. Actual fund values depend on units and NAV."
        : "quarterly compounding. Changing the rate recalculates the entire deposit."}
        {" "}Only payments recorded in Instalments count toward your assets. No cash is moved.</span>
      {error && <span role="alert">{error}</span>}
    </form>
  </Modal>;
}

export function InstalmentsDialog({ asset, save, close }) {
  const day = localDay();
  const { rows, end, missed } = monthlySchedule(asset, day);
  const plan = asset.monthlyPlan;
  const sip = asset.typeId === "mutual_funds";
  const [index, setIndex] = useState(() => rows.find(row => !row.payment)?.index ?? rows.length - 1);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const { payment, due } = rows[index];
  const money = n => display(n, asset.currency);
  const value = monthlyValuation(asset, day).value;
  function submit(event) {
    event.preventDefault();
    try {
      const input = remove ? null : Object.fromEntries(new FormData(event.currentTarget));
      save(setInstalment(asset, index, input));
    } catch (e) { setError(e.message); }
  }
  return <Modal title={"Instalments · " + asset.name} onDismiss={close} wide actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button type="submit" form="instalment">{remove ? "Confirm removal" : payment ? "Save correction" : "Record payment"}</Button>
  </>}>
    <div className="wt-form">
      <div className="wt-finance-preview">
        <div>{title(asset.typeId)} <span>Ends {end}</span></div>
        <div>{plan.payments.length} of {rows.length} paid <span>{missed} missed</span></div>
        <Progress label="Instalments paid" value={plan.payments.length * 100 / rows.length} />
        <div>Contributed <span>{money(Math.round(asset.invested * 100))}</span></div>
        <div>{sip ? "Current value" : "Estimated value"} <strong>{value == null ? "Out of range" : money(Math.round(value * 100))}</strong></div>
      </div>
      <SelectField label="Scheduled instalment" value={index} onChange={event => {
        setIndex(Number(event.target.value)); setRemove(false); setError("");
      }}>
        {rows.map(row => <option value={row.index} key={row.index}>
          {row.due} · {row.status}
        </option>)}
      </SelectField>
      {payment && <span>Recorded payment · {money(payment.amountMinor)}</span>}
      <form id="instalment" key={index} className="wt-form" onSubmit={submit}>
        {remove ? <span role="alert">Remove the {money(payment.amountMinor)} payment dated {payment.date} from this plan?</span> : <>
          <div className="wt-form-row">
            <TextField label="Payment date" name="date" type="date" required min={plan.start} max={day < end ? day : end}
              defaultValue={payment?.date || (due <= day ? due : "")} />
            <TextField label={"Paid (" + asset.currency + ")"} name="amount" required inputMode="decimal"
              defaultValue={major(payment?.amountMinor ?? plan.amountMinor)} />
          </div>
          {sip && <div className="wt-form-row">
            <TextField label="Units allotted" name="units" required inputMode="decimal" defaultValue={payment?.units} />
            <TextField label={"Current NAV (" + asset.currency + ")"} name="nav" required inputMode="decimal" defaultValue={asset.cmp} />
          </div>}
          <span className="wt-caption">{sip ? "Enter the units credited for this payment. Current NAV applies to all units."
            : "Interest accrues from the actual payment date through maturity."} This updates the asset only.</span>
        </>}
        {payment && <Button variant="text" onClick={() => { setRemove(!remove); setError(""); }}>
          {remove ? "Keep payment" : "Remove payment"}
        </Button>}
        {error && <span role="alert">{error}</span>}
      </form>
    </div>
  </Modal>;
}
