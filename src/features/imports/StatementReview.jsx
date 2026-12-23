import { useMemo, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { BottomSheet } from "../../design-system/components/Modal";
import { reviewStatement, statementBatch } from "./statement";
import { invalidNickname } from "./history";
import "./statement.css";

const format = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const PAGE_SIZE = 25;

export default function StatementReview({ rows, incomes, expenses, standard, onDismiss, onConfirm }) {
  const [account, setAccount] = useState(standard ? "Bank" : "HDFC");
  const [changes, setChanges] = useState({});
  const [page, setPage] = useState(0);
  const nickname = account.trim();
  const invalid = invalidNickname(nickname);
  const entries = useMemo(() => reviewStatement(rows, incomes, expenses, nickname), [rows, incomes, expenses, nickname]);
  const selected = entries.filter(row => !row.error && (changes[row.line] ?? !row.duplicate));
  const duplicates = entries.filter(row => row.duplicate).length;
  const rejected = entries.filter(row => row.error).length;
  const credit = selected.reduce((n, row) => n + Math.max(row.minor, 0), 0);
  const debit = selected.reduce((n, row) => n + Math.max(-row.minor, 0), 0);
  const unsafe = !Number.isSafeInteger(credit) || !Number.isSafeInteger(debit);
  const pages = Math.ceil(rows.length / PAGE_SIZE);

  function apply() {
    const id = crypto.randomUUID();
    onConfirm(statementBatch(selected, nickname, id), id, selected.length);
  }

  return (
    <BottomSheet wide title="Review statement" onDismiss={onDismiss} actions={
      <>
        <Button variant="text" onClick={onDismiss}>Cancel</Button>
        <Button disabled={!selected.length || invalid || unsafe} onClick={apply}>Import {selected.length}</Button>
      </>
    }>
      <div className="wt-review">
        <TextField label="Account nickname" value={account} maxLength={40}
          hint="Reuse this nickname for the same account. Changing it resets the selection."
          error={invalid ? "Use a nickname without an account number or special markup." : ""}
          onChange={e => { setAccount(e.target.value); setChanges({}); }} />
        <div role="status" className="wt-caption">
          {duplicates} possible duplicates · {rejected} invalid {rejected === 1 ? "row" : "rows"}. Duplicates start unchecked. Review transfers before importing.
        </div>
        <div className="wt-review-totals">
          {unsafe ? <span role="alert">Select fewer entries. The total is too large.</span> : <>
            <span>Income <strong>{format.format(credit / 100)}</strong></span>
            <span>Expenses <strong>{format.format(debit / 100)}</strong></span>
          </>}
        </div>
        <div className="wt-review-list">
          {entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(row => (
            <label key={row.line}>
              <input type="checkbox" disabled={Boolean(row.error)} checked={!row.error && (changes[row.line] ?? !row.duplicate)}
                onChange={e => setChanges({ ...changes, [row.line]: e.target.checked })} />
              <span>
                <strong>{row.name || "Row " + row.line}</strong>
                <span className="wt-caption">{[row.date, row.reference && "Ref " + row.reference].filter(Boolean).join(" · ")}</span>
                {row.duplicate && <span className="wt-caption">Possible duplicate</span>}
                {row.error && <span className="wt-caption">Row {row.line} · {row.error}</span>}
              </span>
              {Boolean(row.minor) && <span className="money">{format.format(row.minor / 100)}</span>}
            </label>
          ))}
        </div>
        {pages > 1 && <div className="wt-review-pages">
          <Button variant="text" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="text" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>Next</Button>
        </div>}
        <span className="wt-caption">Selected entries, nicknames and references sync with your tracker. The file stays on this device. Undo is available in Import history while these records remain.</span>
      </div>
    </BottomSheet>
  );
}
