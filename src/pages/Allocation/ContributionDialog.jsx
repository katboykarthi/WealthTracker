import { useRef, useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { useOffline } from "../../hooks/useOffline";
import { display } from "../../features/accounts/book";
import { eligibleHoldings, reviewContributions } from "../../features/allocation/contributions";

const blank = () => ({ assetId: null, name: "", amount: "" });

export function ContributionDialog({ currency, holdings, plan, save, close }) {
  const [original] = useState({ holdings, plan });
  const existing = (original.plan.contributions ?? []).filter(item => item.currency === currency);
  const [draft, setDraft] = useState(() => existing.length ? existing.map(row => ({
    assetId: row.assetId, name: row.name, amount: display(row.amountMinor, currency).split(" ")[1],
  })) : [blank()]);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("idle");
  const [problem, setProblem] = useState("");
  const saving = useRef(false);
  const offline = useOffline();
  const choices = eligibleHoldings(original.holdings, currency);
  const pending = status === "pending";
  const stale = status === "stale" || original.plan !== plan || original.holdings.length !== holdings.length ||
    holdings.some((row, index) => row.record !== original.holdings[index].record);
  const update = (index, patch) => {
    setProblem("");
    setDraft(draft.map((row, i) => i === index ? { ...row, ...patch } : row));
  };

  function review() {
    try {
      setPreview(reviewContributions(draft, currency, original.holdings));
      setProblem("");
    } catch (error) { setProblem(error.message); }
  }

  async function confirm() {
    if (saving.current || stale || offline || !preview) return;
    saving.current = true;
    setStatus("pending");
    setProblem("");
    try {
      await save({ type: "setContributions", currency, rows: preview.rows,
        reviewedPlan: original.plan, records: original.holdings.map(row => row.record) });
      close();
    } catch (error) {
      setStatus(error.code === "plan-stale" ? "stale" : "error");
      setProblem("Save unconfirmed. Retry the same plan or reload to check.");
    } finally { saving.current = false; }
  }

  return <Modal wide title={preview ? "Review monthly plan" : "Monthly investment plan"} onDismiss={pending ? undefined : close}>
    <p>Set monthly targets in {currency}. Payments, units, balances and existing instalment schedules stay unchanged.</p>
    {stale && <p role="alert">The plan or holdings changed. Reload before reviewing again.</p>}
    {offline && <p role="status">Reconnect to save this plan.</p>}
    {preview ? <>
      {preview.rows.length > 0 && !original.plan.contributions?.length &&
        <p>Update WealthTracker on every device before saving. Older versions may be unable to open this workspace.</p>}
      <h3>Monthly total / <span className="money">{display(preview.total, currency)}</span></h3>
      {preview.rows.map((row, index) => <div key={index} className="wt-finance-preview">
        <b>{row.name} / {row.assetId === null ? "Custom" : "Holding"}</b>
        <span className="money">{display(row.amountMinor, currency)} / {(100 * row.amountMinor / preview.total).toFixed(1)}%</span>
      </div>)}
      {!preview.rows.length && <p>This removes the saved monthly plan for {currency}.</p>}
      <Button variant="text" disabled={pending} onClick={() => { setPreview(null); setProblem(""); }}>Edit draft</Button>
      <Button disabled={pending || stale || offline} onClick={confirm}>
        {pending ? "Saving..." : preview.rows.length ? "Save monthly plan" : "Remove monthly plan"}
      </Button>
    </> : <>
      {draft.map((row, index) => {
        const selected = choices.findIndex(item => item.id === row.assetId);
        const missing = row.assetId !== null && selected < 0;
        return <div className="wt-finance-preview" key={index}>
          <SelectField label={"Instrument " + (index + 1)} value={missing ? "missing" : String(selected)}
            onChange={e => {
              const item = choices[Number(e.target.value)];
              update(index, { assetId: item?.id ?? null, name: item?.name ?? "" });
            }}>
            <option value="-1">Custom instrument</option>
            {missing && <option disabled value="missing">{row.name} / unavailable</option>}
            {choices.map((item, i) => <option key={i} value={i}>{item.name} / {item.typeId} / {i + 1}</option>)}
          </SelectField>
          {row.assetId === null && <TextField required label={"Instrument name " + (index + 1)}
            maxLength={120} value={row.name} onChange={e => update(index, { name: e.target.value })} />}
          <TextField label={"Monthly amount " + (index + 1) + " (" + currency + ")"} inputMode="decimal"
            required value={row.amount} onChange={e => update(index, { amount: e.target.value })} />
          <Button variant="text" onClick={() => { setDraft(draft.filter((_, i) => i !== index)); setProblem(""); }}>
            Remove instrument {index + 1}
          </Button>
        </div>;
      })}
      <Button variant="tonal" onClick={() => setDraft([...draft, blank()])}>Add instrument</Button>
      <Button onClick={review} disabled={stale || (!draft.length && !existing.length)}>Review monthly plan</Button>
    </>}
    {!stale && problem && <p role="alert">{problem}</p>}
    <Button variant="text" disabled={pending} onClick={close}>Cancel</Button>
  </Modal>;
}
