import { useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { formatBalance } from "../../utils/formatting";

function choiceLabel(row) {
  return [row.date, row.statement.account, row.name, row.statement.reference || "No reference"].join(" · ");
}

export function StatementPairReview({ entry, choices, save, close }) {
  const [selected, setSelected] = useState(null);
  const other = pair => pair.debit === entry ? pair.credit : pair.debit;
  const labels = choices.map(item => choiceLabel(other(item)));
  const counts = new Map();
  for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1);
  const index = choices.findIndex(item => other(item) === selected);
  const pair = choices.length === 1 ? choices[0] : counts.get(labels[index]) === 1 ? choices[index] : null;
  const [reviewed, setReviewed] = useState(null);
  const confirmed = Boolean(pair && reviewed?.debit === pair.debit && reviewed?.credit === pair.credit &&
    reviewed.from === pair.from && reviewed.to === pair.to &&
    reviewed.fromName === pair.fromName && reviewed.toName === pair.toName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function apply() {
    if (!confirmed || busy) return;
    setBusy(true);
    try {
      await save({ type: "pairStatement", ...pair });
      close();
    } catch {
      setError("Could not confirm both entries. Reload and review the statements before trying again.");
      setBusy(false);
    }
  }
  return <section className="wt-form" aria-label="Possible statement transfer">
    <strong>Possible transfer · {formatBalance(Number(entry.amount), "INR")}</strong>
    {choices.length > 1 && <SelectField label="Matching statement entry" value={index} disabled={busy}
      onChange={event => {
        const choice = choices[Number(event.target.value)];
        setSelected(choice ? other(choice) : null);
        setReviewed(null);
      }}>
      <option value={-1}>Choose one of {choices.length} entries</option>
      {labels.map((label, i) => <option key={i} value={i} disabled={counts.get(label) > 1}>{label}</option>)}
    </SelectField>}
    {counts.size < labels.length && <span>Identical choices are disabled. Check the source statements first.</span>}
    {pair && <>
    {[pair.debit, pair.credit].map((row, index) => <div key={index}>
      <strong>{index ? "To" : "From"} {row.statement.account}</strong> · {row.name}
      <span className="wt-caption">{row.date} · {row.statement.reference || "No bank reference"}</span>
    </div>)}
    {pair.debit.month !== pair.credit.month && <strong>These entries affect two reporting months.</strong>}
    {pair.from && <span>Already posted from {pair.fromName} to {pair.toName}. Both account balances stay unchanged.</span>}
    <span>Exclude both entries from income and spending. They stay separate in Activity.
      No money moves. To reverse this choice, edit each entry.</span>
    <Checkbox checked={confirmed} disabled={busy} onChange={checked => setReviewed(checked ? pair : null)}>
      Both entries are the same transfer
    </Checkbox>
    </>}
    {error && <span role="alert">{error}</span>}
    <Button disabled={!confirmed || busy || Boolean(error)} onClick={apply}>Mark both as transfers</Button>
  </section>;
}
