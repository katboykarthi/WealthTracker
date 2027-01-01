import { useState } from "react";
import { Button, ChoiceGroup } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { BottomSheet } from "../../design-system/components/Modal";
import { formatBalance } from "../../utils/formatting";
import { groupNames, resolveReview } from "./reconcile";
import "./sync.css";

const options = [{ id: "local", label: "This device" }, { id: "cloud", label: "Cloud" }];

function details(value) {
  if (value?.type === "document" && value.path) return value.path;
  if (typeof value?.toDate === "function") return value.toDate().toISOString();
  if (value == null || typeof value !== "object") return String(value);
  return Object.entries(value).map(([key, item]) => key + " · " + details(item)).join(", ");
}

function Row({ row }) {
  const amount = row.amount ?? row.value ?? row.target;
  return (
    <div className="wt-sync-record">
      <strong>{row.name || row.date || row.month || "Record"}</strong>
      {amount != null && <span className="money">{formatBalance(amount, row.currency || "INR", false, 2)}</span>}
      {row.name && (row.date || row.month) && <span className="wt-caption">{row.date || row.month}</span>}
      {row.notes && <span className="wt-caption">{row.notes}</span>}
      {row.cashTreatment === "transfer" && <span className="wt-caption">Transfer excluded from totals</span>}
      {row.cashTreatment === "refund" && <span className="wt-caption">Expense refund</span>}
      {Array.isArray(row.savingsEvents) && <span className="wt-caption">
        Saved {formatBalance(row.manualCurrent ?? row.current, row.currency || "INR", false, 2)} · {row.savingsEvents.length} recorded changes
      </span>}
      {row.linkedAssetDeleted && <span className="wt-caption">Using fallback balance</span>}
    </div>
  );
}

function Version({ rows, label, selected }) {
  return (
    <div className="wt-sync-version" data-selected={selected}>
      <span className="wt-caption">{label}</span>
      {rows.length ? rows.map((row, i) => <Row key={i} row={row} />) : <strong>Deleted</strong>}
    </div>
  );
}

function Compare({ entry, selected, choose }) {
  const { field, base, local, cloud, keep } = entry;
  const rows = keep && entry[keep];
  const name = (base[0] || local[0] || cloud[0]).name || groupNames[field];
  const repeated = Math.max(local.length, base.length, cloud.length) > 1;
  const action = !base.length ? "Added" : rows?.length === 0 ? "Deleted" : "Edited";
  return (
    <article className="wt-sync-compare">
      <h3>{groupNames[field]} · {name}</h3>
      {entry.linked && <span className="wt-caption">An asset removal affects a linked goal. Check both before applying.</span>}
      {repeated && <span className="wt-caption">These records share an ID or have no ID. Each version includes the entire set.</span>}
      {keep
        ? <Version rows={rows} label={action + (keep === "local" ? " on this device" : " in the cloud")} />
        : <>
            <div className="wt-sync-pair">
              {options.map(side => <Version key={side.id} rows={entry[side.id]} label={side.label}
                selected={selected === side.id} />)}
            </div>
            <ChoiceGroup label={"Keep for " + name} value={selected} onChange={choose} options={options} />
          </>}
      <details>
        <summary>Compare all fields</summary>
        {[["Last synced", base], ["This device", local], ["Cloud", cloud]].map(([label, version]) => (
          <div key={label}>
            <strong>{label}</strong>
            {version.length ? version.map((row, index) => (
              <dl key={index}>{Object.entries(row).map(([key, value]) => (
                <div key={key}><dt>{key}</dt><dd>{details(value)}</dd></div>
              ))}</dl>
            )) : <p>No record</p>}
          </div>
        ))}
      </details>
    </article>
  );
}

function ChangeList({ entries, selections, choose }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(entries.length / 5);
  return <>
    {entries.slice(page * 5, page * 5 + 5).map(entry => <Compare key={entry.key} entry={entry}
      selected={selections?.get(entry.key)} choose={side => choose(entry.key, side)} />)}
    {pages > 1 && <div className="wt-sync-pages">
      <Button variant="text" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
      <span role="status">{page + 1} / {pages}</span>
      <Button variant="text" disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
  </>;
}

function ConflictReview({ review, resolve, dismiss }) {
  const [selections, setSelections] = useState(new Map());
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { choices, automatic, refreshed } = review;
  const remaining = choices.length - selections.size;
  const detached = remaining ? [] : resolveReview(review, selections).detached;
  function choose(key, side) {
    setSelections(new Map(selections).set(key, side));
    setConfirm(false);
    setError("");
  }
  async function apply() {
    setPending(true);
    setError("");
    try {
      await resolve(selections, confirm);
    } catch (failure) {
      setError(failure.code === "tracker-capacity" ? "The combined records exceed the profile size limit. Choose Later to review local additions."
        : failure.code === "permission-denied" ? "Cloud access was denied. Your local changes are still here."
        : "Couldn’t confirm the save. Your choices are still here. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <BottomSheet wide title="Review changes" contentLabel="Records to reconcile" onDismiss={pending ? undefined : dismiss}
      actions={<>
        {error && <span role="alert" className="wt-sync-error">{error}</span>}
        <Button variant="text" disabled={pending} onClick={dismiss}>Later</Button>
        <Button disabled={pending || remaining > 0 || (detached.length > 0 && !confirm)} onClick={apply}>
          {pending ? "Checking…" : "Apply changes"}
        </Button>
      </>}>
      <div className="wt-sync-review" inert={pending}>
        {refreshed && <span role="alert">Records changed again. Check the latest versions before applying.</span>}
        <span>{choices.length ? "Choose which version to keep for each conflict. Applying replaces the other version."
          : "Your changes and the cloud records can be combined without choosing between versions."}</span>
        {choices.length > 0 && <>
          <span className="wt-caption" role="status">{selections.size} of {choices.length} chosen</span>
          <ChangeList entries={choices} selections={selections} choose={choose} />
        </>}
        {automatic.length > 0 && <details open={!choices.length}>
          <summary>{automatic.length} independent {automatic.length === 1 ? "change" : "changes"} included</summary>
          <ChangeList entries={automatic} />
        </details>}
        {detached.length > 0 && <Checkbox className="wt-sync-confirm" checked={confirm} onChange={setConfirm}>
          Use the saved fallback balance for these goals because a linked asset was removed
          {detached.map((goal, index) => <strong key={index}>{goal.name} · {formatBalance(goal.manualCurrent ?? goal.current ?? 0, goal.currency || "INR", false, 2)}</strong>)}
        </Checkbox>}
        <span className="wt-caption">Choose Later to keep working here. Unsaved edits are lost if you reload or sign out.</span>
      </div>
    </BottomSheet>
  );
}

export default function SyncNotice({ text, conflict, resolveConflict, retrySave }) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="wt-sync-notice">
      <span role="alert">{text}</span>
      {conflict ? <Button variant="tonal" onClick={() => setOpen(true)}>Review changes</Button>
        : <Button variant="tonal" onClick={retrySave}>Retry save</Button>}
    </div>
    {open && conflict && <ConflictReview key={conflict.revision} review={conflict} resolve={resolveConflict}
      dismiss={() => setOpen(false)} />}
  </>;
}
