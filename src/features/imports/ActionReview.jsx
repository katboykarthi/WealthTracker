import { useMemo, useState } from "react";
import { display } from "../accounts/book";
import { TradeAccount, TradeCashPreview, useTradeAccounts } from "../accounts/TradeAccounts";
import { actionBatch, reviewActions } from "./actions";
import { ImportReview, ReviewRows, useImportReview } from "./ImportReview";

export default function ActionReview({ rows, assets, book, onDismiss, onConfirm }) {
  const entries = useMemo(() => reviewActions(rows, assets), [rows, assets]);
  const [choices, setChoices] = useState({});
  const accounts = useTradeAccounts(book);
  const build = (selected, id) => actionBatch(selected, id, book, choices);
  const review = useImportReview(entries, build, onConfirm, { autoSelect: false, bulkLabel: "Select holdings on page" });
  let preview, problem;
  if (review.selected.length && Object.values(choices).some(Boolean)) {
    try { preview = build(review.selected, "preview"); }
    catch (error) { problem = error.message; }
  }
  return <ImportReview title="Review corporate actions" review={review} invalid={Boolean(problem)} onDismiss={onDismiss} action="Update">
    <span className="wt-caption">Select holdings to apply all listed actions in date order. Check the opening shares
      and current price. You can undo the latest action file before leaving Import or correct actions later in Trades.</span>
    {["INR", "USD"].filter(unit => entries.some(entry => entry.currency === unit &&
      entry.preview?.some(row => row.cashMinor))).map(unit => <div key={unit}>
      <span className="wt-caption">Cash in lieu posts on the action date. Leave unchanged if already posted.
        Update all devices before importing cash settlements.</span>
      <TradeAccount state={accounts} currency={unit} value={choices[unit]} select={value => {
        setChoices({ ...choices, [unit]: value });
        review.invalidate();
      }} />
    </div>)}
    {problem && <span role="alert">{problem}</span>}
    {preview && <TradeCashPreview batch={preview} />}
    <ReviewRows review={review}>{entry => <span>
      <strong>{entry.name} · {entry.currency}</strong>
      {entry.error ? <span className="wt-loss">Starting at line {entry.line} · {entry.error}</span> : <>
        {entry.preview.map(row => <span className="wt-caption" key={row.id}>
          {row.date} · {row.kind === "split" ? "Split" : "Bonus"} {row.count} for {row.per} · {row.before} → {row.after} shares
          {row.cashMinor && " · Fraction " + row.fraction + " · Cash " + display(row.cashMinor, row.currency) +
            " · Cost " + display(row.basis, row.currency) + " · Gain / loss " + display(row.gain, row.currency)}
        </span>)}
        <span className="wt-caption">Current price {entry.next.cmp} · Value {entry.next.value} · Remaining cost {entry.next.invested}</span>
      </>}
    </span>}</ReviewRows>
  </ImportReview>;
}
