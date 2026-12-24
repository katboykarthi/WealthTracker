import { useMemo, useState } from "react";
import { ASSET_TYPES } from "../../constants";
import { TextField } from "../../design-system/components/Controls";
import { ImportReview, useImportReview } from "./ImportReview";
import { formatBalance } from "../../utils/formatting";
import { invalidNickname } from "./history";
import { holdingsBatch, reviewHoldings } from "./holdings";

export default function HoldingsReview({ rows, mode, assets, standard, onConfirm, onDismiss }) {
  const [account, setAccount] = useState(standard ? "Portfolio" : "Angel One");
  const nickname = account.trim();
  const entries = useMemo(() => reviewHoldings(rows, assets, nickname, mode), [rows, assets, nickname, mode]);
  const source = standard ? "standard" : "angelone";
  const review = useImportReview(entries, (rows, id) => holdingsBatch(rows, nickname, source, id), onConfirm);
  const { selected } = review;
  const updates = selected.filter(row => row.existing).length;
  const total = selected.reduce((sum, row) => sum + row.minor, 0);
  const invalid = invalidNickname(nickname);
  const safe = Number.isSafeInteger(total);

  return (
    <ImportReview title="Review holdings" onDismiss={onDismiss} review={review} invalid={invalid || !safe}>
      <TextField label="Portfolio nickname" value={account} maxLength={40}
        hint="Use a different nickname for each account. Changing it resets the selection."
        error={invalid ? "Use a nickname without an account number or special markup." : ""}
        onChange={event => { setAccount(event.target.value); review.reset(); }} />
      <span className="wt-caption">Matches and possible duplicates start unchecked. Check the account, value and quantity. History can undo the latest import on each unchanged holding. Recovery copies count toward your storage limit.</span>
      <div className="wt-review-totals" role="status">
        <span>{selected.length - updates} new · {updates} updates · {entries.filter(row => row.error).length} unavailable</span>
        {safe ? <strong>{formatBalance(total / 100)}</strong> : <span role="alert">Choose fewer holdings.</span>}
      </div>
      {review.bulk}
      <div className="wt-review-list">
        {review.visible.map(row => (
          <label key={row.line}>
            <input type="checkbox" disabled={Boolean(row.error)} checked={review.checked(row)}
              onChange={event => review.toggle(row, event.target.checked)} />
            <span>
              <strong>{row.name || "Row " + row.line}</strong>
              <span className="wt-caption">{[ASSET_TYPES.find(item => item.id === row.typeId)?.label,
                row.isin, row.symbol, row.quantity && "Qty " + row.quantity].filter(Boolean).join(" · ")}</span>
              <span className="wt-caption">{row.error ? "Row " + row.line + " · " + row.error
                : row.existing ? "Update by " + (row.byIsin ? "ISIN" : "name") + " · " +
                  row.existing.name + " · previously " + formatBalance(row.existing.value)
                  : row.duplicate ? "Append · possible duplicate" : "New holding"}</span>
            </span>
            {row.minor > 0 && <span className="money">{formatBalance(row.minor / 100)}</span>}
          </label>
        ))}
      </div>
      {review.pager}
    </ImportReview>
  );
}
