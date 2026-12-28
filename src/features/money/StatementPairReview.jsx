import { useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { formatBalance } from "../../utils/formatting";

export function StatementPairReview({ pair, save, close }) {
  const [reviewed, setReviewed] = useState(null);
  const confirmed = reviewed?.debit === pair.debit && reviewed?.credit === pair.credit;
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
    <strong>Possible transfer on {pair.debit.date} · {formatBalance(Number(pair.debit.amount), "INR")}</strong>
    {[pair.debit, pair.credit].map((row, index) => <div key={index}>
      <strong>{index ? "To" : "From"} {row.statement.account}</strong> · {row.name}
      <span className="wt-caption">{row.statement.reference || "No bank reference"}</span>
    </div>)}
    <span>Exclude both entries from income and spending. They stay separate in Activity.
      No money moves. To reverse this choice, edit each entry.</span>
    <Checkbox checked={confirmed} disabled={busy} onChange={checked => setReviewed(checked ? pair : null)}>
      Both entries are the same transfer
    </Checkbox>
    {error && <span role="alert">{error}</span>}
    <Button disabled={!confirmed || busy || Boolean(error)} onClick={apply}>Mark both as transfers</Button>
  </section>;
}
