import { useMemo, useState } from "react";
import { TextField } from "../../design-system/components/Controls";
import { ImportReview, useImportReview } from "./ImportReview";
import { reviewStatement, statementBatch } from "./statement";
import { invalidNickname } from "./history";

const format = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export default function StatementReview({ rows, incomes, expenses, standard, onDismiss, onConfirm }) {
  const [account, setAccount] = useState(standard ? "Bank" : "HDFC");
  const nickname = account.trim();
  const invalid = invalidNickname(nickname);
  const entries = useMemo(() => reviewStatement(rows, incomes, expenses, nickname), [rows, incomes, expenses, nickname]);
  const review = useImportReview(entries, (rows, id) => statementBatch(rows, nickname, id), onConfirm);
  const { selected } = review;
  const duplicates = entries.filter(row => row.duplicate).length;
  const rejected = entries.filter(row => row.error).length;
  const credit = selected.reduce((n, row) => n + Math.max(row.minor, 0), 0);
  const debit = selected.reduce((n, row) => n + Math.max(-row.minor, 0), 0);
  const unsafe = !Number.isSafeInteger(credit) || !Number.isSafeInteger(debit);

  return (
    <ImportReview title="Review statement" onDismiss={onDismiss} review={review} invalid={invalid || unsafe}>
      <TextField label="Account nickname" value={account} maxLength={40}
        hint="Reuse this nickname for the same account. Changing it resets the selection."
        error={invalid ? "Use a nickname without an account number or special markup." : ""}
        onChange={e => { setAccount(e.target.value); review.reset(); }} />
      <div role="status" className="wt-caption">
        {duplicates} possible {duplicates === 1 ? "duplicate" : "duplicates"} · {rejected} invalid {rejected === 1 ? "row" : "rows"}. Duplicates start unchecked. Review transfers before importing.
      </div>
      <div className="wt-review-totals">
        {unsafe ? <span role="alert">Select fewer entries. The total is too large.</span> : <>
          <span>Income <strong>{format.format(credit / 100)}</strong></span>
          <span>Expenses <strong>{format.format(debit / 100)}</strong></span>
        </>}
      </div>
      {review.bulk}
      <div className="wt-review-list">
        {review.visible.map(row => (
          <label key={row.line}>
            <input type="checkbox" disabled={Boolean(row.error)} checked={review.checked(row)}
              onChange={e => review.toggle(row, e.target.checked)} />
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
      {review.pager}
      <span className="wt-caption">Selected entries, nicknames and references sync with your tracker. The file stays on this device. Undo is available in Import history while these records remain.</span>
    </ImportReview>
  );
}
