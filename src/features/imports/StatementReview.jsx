import { useMemo, useState } from "react";
import { readBook } from "../accounts/book";
import { localDay } from "../wealth/calendar";
import { canReceive } from "./statementPosting";
import { SelectField, TextField } from "../../design-system/components/Controls";
import { ImportReview, ReviewRows, useImportReview } from "./ImportReview";
import { reviewStatement, statementBatch } from "./statement";
import { invalidNickname } from "./history";
import { runningBalances } from "./runningBalances";
import { BalanceCheck, RunningBalanceNotice } from "./BalanceCheck";
import { readableDescription } from "../money/readableDescription";

const format = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export default function StatementReview({ initialAccountId, rows, incomes, expenses, book, standard, onDismiss, onConfirm }) {
  const pdf = Boolean(rows[0]?.page);
  const check = useMemo(() => pdf ? null : runningBalances(rows), [pdf, rows]);
  const needsReview = check && check.state !== "match";
  const differences = useMemo(() => new Map(check?.differences?.map(item => [item.line, item.expected])), [check]);
  const [account, setAccount] = useState(standard ? "Bank" : "HDFC");
  const [accountId, setAccountId] = useState(initialAccountId || "");
  const ledger = useMemo(() => {
    try { return readBook(book); } catch { return null; }
  }, [book]);
  const options = ledger ? [...ledger.accounts.values()].filter(canReceive) : [];
  const destination = options.find(row => row.id === accountId);
  const nickname = destination?.name ?? account.trim();
  const invalid = accountId ? !destination : invalidNickname(nickname);
  const today = localDay();
  const entries = useMemo(() => {
    const reviewed = reviewStatement(rows, incomes, expenses, nickname, destination, ledger?.linked);
    if (!destination) return reviewed;
    return reviewed.map(row => {
      if (row.error) return row;
      if (row.date < destination.date || row.date > today) return { ...row, error: "Outside account dates" };
      if (row.date === destination.date) return { ...row, duplicate: true, openingDay: true };
      return row;
    });
  }, [rows, incomes, expenses, nickname, destination, ledger, today]);
  const review = useImportReview(entries, (selectedRows, id) => {
    const batch = statementBatch(selectedRows, nickname, id);
    return accountId ? { ...batch, accountId, batchId: id, reviewedBook: book } : batch;
  }, onConfirm, { autoSelect: !pdf && !needsReview });
  const { selected } = review;
  const duplicates = entries.filter(row => row.duplicate).length;
  const rejected = entries.filter(row => row.error).length;
  const credit = selected.reduce((n, row) => n + Math.max(row.minor, 0), 0);
  const debit = selected.reduce((n, row) => n + Math.max(-row.minor, 0), 0);
  const projected = (destination?.balance ?? 0) + (credit - debit);
  const unsafe = !Number.isSafeInteger(projected) || !Number.isSafeInteger(credit) || !Number.isSafeInteger(debit);

  return (
    <ImportReview title="Review statement" onDismiss={onDismiss} review={review} invalid={invalid || unsafe}>
      {pdf && <span className="wt-caption">PDF review · Check the date, direction and amount against each page.
        Select the entries to import. Dates use day first or ISO.</span>}
      {(options.length > 0 || accountId) && <SelectField label="Post to account" value={accountId}
        onChange={e => { setAccountId(e.target.value); review.reset(); }}>
        <option value="">Income and expenses only</option>
        {options.map(row => <option key={row.id} value={row.id}>{row.name} · {row.group || row.type} · INR</option>)}
      </SelectField>}
      {accountId && !destination && <span role="alert">Choose an available account again.</span>}
      {destination && !unsafe && <div className="wt-caption" role="status">
        <strong>{destination.name}{destination.group && " · " + destination.group}</strong>
        <div>Account balance after import: {format.format(projected / 100)}</div>
        Selected rows also update this account. Exclude transfers already posted.
      </div>}
      {!accountId && <TextField label="Account nickname" value={account} maxLength={40}
        hint="Reuse this nickname for the same account. Changing it resets the selection."
        error={invalid ? "Use a nickname without an account number or special markup." : ""}
        onChange={e => { setAccount(e.target.value); review.reset(); }} />}
      <div role="status" className="wt-caption">
        {duplicates} possible {duplicates === 1 ? "duplicate" : "duplicates"} · {rejected} invalid {rejected === 1 ? "row" : "rows"}. Duplicates start unchecked. Credits start as income and debits as expenses. Edit them in Money after importing to mark transfers or refunds.
      </div>
      <div className="wt-review-totals">
        {unsafe ? <span role="alert">Select fewer entries. The total is too large.</span> : <>
          <span>Income <strong>{format.format(credit / 100)}</strong></span>
          <span>Expenses <strong>{format.format(debit / 100)}</strong></span>
        </>}
      </div>
      <RunningBalanceNotice check={check} />
      {needsReview && <span className="wt-caption">Rows start unchecked. Compare the file before selecting entries.</span>}
      <BalanceCheck check={check} key={accountId ? "bank-" + accountId : "cash-" + nickname} credit={credit} debit={debit} omitted={entries.length - selected.length} />
      <ReviewRows review={review}>{row => {
        const desc = readableDescription(row.name || ("Row " + row.line));
        return <>
          <span>
            {pdf && <span className="wt-caption">PDF page {row.page}</span>}
            <strong>{desc.title}</strong>
            <span className="wt-caption">{[row.date, row.reference && "Ref " + row.reference].filter(Boolean).join(" · ")}</span>
            {desc.simplified && desc.raw && (
              <details className="wt-caption">
                <summary>Original description</summary>
                <span>{desc.raw}</span>
              </details>
            )}
            {check && Number.isSafeInteger(row.balanceMinor) && <span className="wt-caption">
              Row {row.line} · Balance {format.format(row.balanceMinor / 100)}
              {differences.has(row.line) && <strong>Expected {format.format(differences.get(row.line) / 100)}</strong>}
            </span>}
            {row.duplicate && <span className="wt-caption wt-loss">{row.openingDay ? "Check opening balance before selecting" : "Possible duplicate"}</span>}
            {row.missingReference && <span className="wt-caption">Same date, description and amount. One bank reference is missing.</span>}
            {row.error && <span className="wt-caption wt-loss">Row {row.line} · {row.error}</span>}
          </span>
          {Boolean(row.minor) && <span className={"money " + (row.minor > 0 ? "wt-gain" : "wt-loss")}>{format.format(row.minor / 100)}</span>}
        </>;
      }}</ReviewRows>
      <span className="wt-caption">Selected entries, nicknames and references sync with your tracker. The file stays on this device. Undo is available in Import history while these records remain.</span>
    </ImportReview>
  );
}
