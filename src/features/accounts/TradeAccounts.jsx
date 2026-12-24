import { useMemo } from "react";
import { SelectField } from "../../design-system/components/Controls";
import { display, readBook } from "./book";

export function useTradeAccounts(book) {
  return useMemo(() => {
    try { return readBook(book); }
    catch { return null; }
  }, [book]);
}

export function TradeAccount({ state, currency, value, select }) {
  if (!state) return <span role="alert">Cash account history unavailable. Cash posting is paused.</span>;
  const options = [...state.accounts.values()].filter(a => !a.archived && a.currency === currency);
  if (!options.length && !value) return <span className="wt-caption">Add an active {currency} account in Money to post trade cash.</span>;
  return <SelectField label={"Cash account (" + currency + ")"} value={value || ""} onChange={e => select(e.target.value)}>
    <option value="">Keep cash unchanged</option>
    {value && !options.some(a => a.id === value) && <option disabled value={value}>Account unavailable</option>}
    {options.map(a => <option key={a.id} value={a.id}>{a.name} · {display(a.balance, a.currency)}</option>)}
  </SelectField>;
}

export function TradeCashPreview({ batch }) {
  if (!batch.accountBook) return null;
  const before = readBook(batch.reviewedBook);
  const after = readBook(batch.accountBook);
  const posted = batch.accountBook.events.slice(batch.reviewedBook.events.length);
  const affected = posted.map(event => event.kind === "undo"
    ? before.tradeLinks.get(event.original).account : event.account);
  return [...new Set(affected)].map(id => {
    const { name, balance, currency } = after.accounts.get(id);
    const prior = before.accounts.get(id).balance;
    const delta = balance - prior;
    return <div key={id} className="wt-finance-preview">
      <div>{name} · Trade cash {Number.isSafeInteger(delta) && <strong>{display(delta, currency)}</strong>}</div>
      <div>Balance <span>{display(prior, currency)} → {display(balance, currency)}</span></div>
      {balance < 0 && <span className="wt-loss">This will leave a negative balance.</span>}
    </div>;
  });
}
