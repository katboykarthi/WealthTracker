import { useMemo, useState } from "react";
import { TextField } from "../../design-system/components/Controls";
import { display } from "../accounts/book";
import { parsePaise } from "../../utils/amounts";
import { brokerBatch, reviewBroker } from "./broker";
import { invalidNickname } from "./history";
import { ImportReview, ReviewRows, useImportReview } from "./ImportReview";

function Preview({ batch }) {
  const positions = [...batch.changes].concat(batch.additions.map(stock => [null, stock]));
  return <details className="wt-balance-check" open={positions.length <= 3}>
    <summary>Check resulting holdings ({positions.length})</summary>
    <div className="wt-form">
      {positions.map(([before, after]) => <div className="wt-finance-preview" key={JSON.stringify(after.id)}>
        <div>{after.name} · {after.currency} <strong>{before?.shares ?? 0} → {after.shares} shares</strong></div>
        <div>Remaining cost <span>{display(parsePaise(after.invested), after.currency)}</span></div>
        <div>Total realized gain / loss <span>{display(after.realizedMinor, after.currency)}</span></div>
      </div>)}
    </div>
  </details>;
}

export default function BrokerReview({ rows, assets, onConfirm, onDismiss }) {
  const [nickname, setNickname] = useState("Broker");
  const account = nickname.trim();
  const entries = useMemo(() => reviewBroker(rows, assets, account), [rows, assets, account]);
  const review = useImportReview(entries, (selected, id) => brokerBatch(selected, account, id), onConfirm);
  const { selected } = review;
  const links = selected.filter(row => row.link).length;
  const invalid = invalidNickname(account);
  let preview, problem;
  if (selected.length && !invalid) {
    try { preview = brokerBatch(selected, account, "preview"); }
    catch (error) { problem = error.message; }
  }
  return <ImportReview title="Review stock trades" onDismiss={onDismiss} review={review}
    invalid={invalid || Boolean(problem)}>
    <TextField label="Broker nickname" value={nickname} maxLength={40}
      hint="Reuse this nickname for the same account. Changing it resets the selection."
      error={invalid ? "Enter a nickname without an account number or special markup." : ""}
      onChange={event => { setNickname(event.target.value); review.reset(); }} />
    <span className="wt-caption">Existing holdings start unchecked. Matched trades only gain a broker reference.
      Check the shares before saving. This leaves cash accounts unchanged and has no batch undo.</span>
    <div className="wt-review-totals" role="status">
      {selected.length - links} new · {links} matched · {entries.filter(row => row.error).length} unavailable
    </div>
    {problem && <span role="alert" className="wt-loss">{problem}</span>}
    {preview && <Preview batch={preview} />}
    <ReviewRows review={review}>{row => <span>
      <strong>{row.name || "Row " + row.line} · {row.reference}</strong>
      {row.trade && <span className="wt-caption">{row.date} · {row.kind === "buy" ? "Buy" : "Sell"} {row.trade.quantity}
        {" × "}{row.currency} {row.trade.price} · Fees {display(row.trade.feeMinor, row.currency)}</span>}
      <span className="wt-caption">Row {row.line} · {row.error || row.note || "New holding"}</span>
    </span>}</ReviewRows>
  </ImportReview>;
}
