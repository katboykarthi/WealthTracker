import { useMemo, useState } from "react";
import { SelectField } from "../../design-system/components/Controls";
import { display, readBook } from "../accounts/book";
import { canReceive, statementLinks } from "./statementLinks";
import { ImportReview, ReviewRows, useImportReview } from "./ImportReview";

export default function StatementLinkReview({ batch, incomes, expenses, book, onDismiss, onConfirm }) {
  const [accountId, setAccountId] = useState("");
  const [reverse, setReverse] = useState(false);
  const accounts = useMemo(() => {
    try { return [...readBook(book).accounts.values()].filter(canReceive); }
    catch { return []; }
  }, [book]);
  const account = accounts.find(row => row.id === accountId);
  const entries = useMemo(() => account ? statementLinks({ accountBook: book, incomes, expenses },
    batch.id, account.id, reverse) : [], [batch.id, account, reverse, book, incomes, expenses]);
  const review = useImportReview(entries, (selected, operationId) => ({
    reviewedBook: book, reviewedIncomes: incomes, reviewedExpenses: expenses,
    linkStatement: { batchId: batch.id, accountId, reverse, operationId, keys: selected.map(row => row.key) },
  }), onConfirm, { autoSelect: false, bulkLabel: "Select eligible on page" });
  const movement = row => reverse ? -row.source.value : row.source.value;
  let projected = account?.balance;
  let safe = Boolean(account);
  for (const row of review.selected) {
    projected += movement(row);
    if (!Number.isSafeInteger(projected)) safe = false;
  }
  return <ImportReview title="Statement links" review={review} action={reverse ? "Reverse" : "Link"}
    invalid={!safe} onDismiss={onDismiss}>
    <strong>{batch.account} · {batch.count} records</strong>
    <span className="wt-caption">Choose the bank account for this statement. The income and expense records stay in place.</span>
    <SelectField label="Bank account" value={accountId} onChange={e => { setAccountId(e.target.value); review.reset(); }}>
      <option value="">Choose an account</option>
      {accounts.map(row => <option key={row.id} value={row.id}>{row.name} · {row.group || row.type} · INR</option>)}
    </SelectField>
    {!accounts.length && <span role="alert">Open an INR savings or current account in Money first.</span>}
    {account && <>
      <strong>{account.name} · {account.group || account.type}</strong>
      <SelectField label="Posting action" value={reverse ? "reverse" : "link"} onChange={e => {
        setReverse(e.target.value === "reverse");
        review.reset();
      }}>
        <option value="link">Link unposted records</option>
        <option value="reverse">Reverse account links</option>
      </SelectField>
      <span className="wt-caption">{reverse ? "Selected postings will be reversed today. Their original entries stay in account history."
        : "Post on the original dates. Check for transfers, repeated entries and amounts already in the opening balance."}</span>
      <div role="status" className="wt-review-totals">
        <span>Current balance<strong>{display(account.balance, "INR")}</strong></span>
        <span>After selection<strong>{safe ? display(projected, "INR") : "Total too large"}</strong></span>
      </div>
      <span className="wt-caption">{entries.filter(row => row.error).length} unavailable · {review.selected.length} selected</span>
      <ReviewRows review={review}>{row => <>
        <span>
          <strong>{row.name || "Unnamed record"}</strong>
          <span className="wt-caption">{[row.source?.date, row.reference, row.source?.refund && "Refund"].filter(Boolean).join(" · ")}</span>
          {row.error ? <span className="wt-caption">{row.error}</span> : <>
            {row.openingDay && <span className="wt-caption">Check opening balance</span>}
            {row.repeated && <span className="wt-caption">Possible duplicate</span>}
          </>}
        </span>
        {!row.error && <span className="money">{display(movement(row), "INR")}</span>}
      </>}</ReviewRows>
    </>}
  </ImportReview>;
}
