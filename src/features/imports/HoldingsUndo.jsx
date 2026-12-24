import { useMemo } from "react";
import { formatBalance } from "../../utils/formatting";
import { valueWealth } from "../wealth/valuation";
import { reviewHoldingUndo } from "./holdingUndo";
import { ImportReview, useImportReview } from "./ImportReview";

function description(asset) {
  const qty = asset.shares ?? asset.units ?? asset.quantity;
  return [asset.name, formatBalance(asset.value, asset.currency || "INR"), qty != null && "Qty " + qty]
    .filter(Boolean).join(" · ");
}

function Consequences({ row }) {
  if (row.error) return <span className="wt-caption">{row.error}</span>;
  const restored = row.previous && valueWealth([row.previous], [], "INR").holdings[0];
  return <>
    <span className="wt-caption">{restored ? "Restore " + description(restored) : "Remove this holding"}</span>
    {row.linked.map((goal, index) => (
      <span className="wt-caption" key={index}>
        {goal.name} {restored ? "will stay linked." :
          "will use its fallback balance of " + formatBalance(goal.manualCurrent ?? goal.current ?? 0) + "."}
      </span>
    ))}
  </>;
}

export default function HoldingsUndo({ batch, assets, goals, onConfirm, onDismiss }) {
  const entries = useMemo(() => reviewHoldingUndo(assets, goals, batch.id).map((row, line) =>
    ({ ...row, line, duplicate: Boolean(row.linked.length) })), [assets, goals, batch.id]);
  const review = useImportReview(entries, rows => ({
    undoHoldings: batch.id, selected: rows.map(row => row.asset), reviewedGoals: goals,
  }), onConfirm, { undo: true });
  const updates = review.selected.filter(row => row.previous).length;
  return (
    <ImportReview title="Undo holdings import" onDismiss={onDismiss} review={review}>
      <strong>{batch.account}</strong>
      <span className="wt-caption">Only unchanged holdings from this import can be undone. Select linked holdings individually to confirm the effect on goals.</span>
      <div className="wt-review-totals" role="status">
        {review.selected.length - updates} to remove · {updates} to restore · {entries.filter(row => row.error).length} unavailable
      </div>
      {!entries.length && <span>No holdings remain from this import.</span>}
      {review.bulk}
      <div className="wt-review-list">
        {review.visible.map(row => (
          <label key={row.line}>
            <input type="checkbox" disabled={Boolean(row.error)} checked={review.checked(row)}
              onChange={event => review.toggle(row, event.target.checked)} />
            <span>
              <strong>{description(row.asset)}</strong>
              <Consequences row={row} />
            </span>
          </label>
        ))}
      </div>
      {review.pager}
    </ImportReview>
  );
}
