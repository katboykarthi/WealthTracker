import { useMemo, useState } from "react";
import { ASSET_TYPES } from "../../constants";
import { Button, TextField } from "../../design-system/components/Controls";
import { BottomSheet } from "../../design-system/components/Modal";
import { formatBalance } from "../../utils/formatting";
import { invalidNickname } from "./history";
import { holdingsBatch, reviewHoldings } from "./holdings";
import "./statement.css";

export default function HoldingsReview({ rows, mode, assets, standard, onConfirm, onDismiss }) {
  const [account, setAccount] = useState(standard ? "Portfolio" : "Angel One");
  const [selection, setSelection] = useState({});
  const [page, setPage] = useState(0);
  const nickname = account.trim();
  const entries = useMemo(() => reviewHoldings(rows, assets, nickname, mode), [rows, assets, nickname, mode]);
  const checked = row => !row.error && (selection[row.line] ?? !row.duplicate);
  const selected = entries.filter(checked);
  const updates = selected.filter(row => row.existing).length;
  const pages = Math.ceil(entries.length / 25);
  const total = selected.reduce((sum, row) => sum + row.minor, 0);
  const invalid = invalidNickname(nickname);
  const safe = Number.isSafeInteger(total);

  function apply() {
    const source = standard ? "standard" : "angelone";
    onConfirm(holdingsBatch(selected, nickname, source, crypto.randomUUID()), selected.length);
  }

  return (
    <BottomSheet wide title="Review holdings" onDismiss={onDismiss} actions={
      <>
        <Button variant="text" onClick={onDismiss}>Cancel</Button>
        <Button disabled={!selected.length || invalid || !safe} onClick={apply}>Import {selected.length}</Button>
      </>
    }>
      <div className="wt-review">
        <TextField label="Portfolio nickname" value={account} maxLength={40}
          hint="Use a different nickname for each account. Changing it resets the selection."
          error={invalid ? "Use a nickname without an account number or special markup." : ""}
          onChange={event => { setAccount(event.target.value); setSelection({}); }} />
        <span className="wt-caption">Matches and possible duplicates start unchecked. Check the account, value and quantity before selecting them. Holding changes cannot be undone here.</span>
        <div className="wt-review-totals" role="status">
          <span>{selected.length - updates} new · {updates} updates · {entries.filter(row => row.error).length} unavailable</span>
          {safe ? <strong>{formatBalance(total / 100)}</strong> : <span role="alert">Choose fewer holdings.</span>}
        </div>
        <div className="wt-review-list">
          {entries.slice(page * 25, page * 25 + 25).map(row => (
            <label key={row.line}>
              <input type="checkbox" disabled={Boolean(row.error)} checked={checked(row)}
                onChange={event => setSelection({ ...selection, [row.line]: event.target.checked })} />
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
        {pages > 1 && <div className="wt-review-pages">
          <Button variant="text" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="text" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>Next</Button>
        </div>}
      </div>
    </BottomSheet>
  );
}
