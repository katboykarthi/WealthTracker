import { useMemo, useState } from "react";
import { SelectField, TextField } from "../../design-system/components/Controls";
import { display } from "../accounts/book";
import { TradeAccount, TradeCashPreview, useTradeAccounts } from "../accounts/TradeAccounts";
import { withTradeCash } from "../accounts/tradeCash";
import { listingFor } from "../wealth/stockQuotes";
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
        <div>{after.name} · {after.currency} <strong>{before?.shares ?? 0} → {after.shares} {Number(after.shares) === 1 ? "share" : "shares"}</strong></div>
        <div className="wt-caption">{listingFor(after) ? "Quote listing " + listingFor(after)
          : "No confirmed listing. Use Update prices to select one."}</div>
        <div>Remaining cost <span>{display(parsePaise(after.invested), after.currency)}</span></div>
        <div>Total realized gain / loss <span>{display(after.realizedMinor, after.currency)}</span></div>
      </div>)}
    </div>
  </details>;
}

export default function BrokerReview({ rows, assets, book, onConfirm, onDismiss }) {
  const [nickname, setNickname] = useState(rows[0]?.report === "trade_book" ? "Angel One" : "Broker");
  const [choices, setChoices] = useState({});
  const [settle, setSettle] = useState(false);
  const accounts = useTradeAccounts(book);
  const account = nickname.trim();
  const entries = useMemo(() => reviewBroker(rows, assets, account), [rows, assets, account]);
  const build = (selected, id) => withTradeCash(
    brokerBatch(selected, account, id, { settlementAccounts: settle ? choices : {} }), book, choices);
  const review = useImportReview(entries, build, onConfirm);
  const { selected } = review;
  const links = selected.filter(row => row.link).length;
  const canSettle = entries.some(row => !row.error && !row.link && choices[row.currency] && row.settlement > row.date);
  const later = selected.filter(row => !row.link && choices[row.currency] && row.settlement > row.date).length;
  const invalid = invalidNickname(account);
  let preview, problem;
  if (selected.length && !invalid) {
    try { preview = build(selected, "preview"); }
    catch (error) { problem = error.message; }
  }
  return <ImportReview title="Review stock trades" onDismiss={onDismiss} review={review}
    invalid={invalid || Boolean(problem)}>
    <TextField label="Broker nickname" value={nickname} maxLength={40}
      hint="Reuse this nickname for the same account. Changing it resets the selection."
      error={invalid ? "Enter a nickname without an account number or special markup." : ""}
      onChange={event => { setNickname(event.target.value); setChoices({}); setSettle(false); review.reset(); }} />
    <span className="wt-caption">Existing holdings start unchecked. Matched trades only gain a broker reference.
      Only new trades post to the chosen account. Cash uses the trade date by default. Review undo in Import history.
      Same-day trades use execution time when supplied, then file order.</span>
    {["INR", "USD"].filter(unit => entries.some(row => !row.error && !row.link && row.currency === unit)).map(unit =>
      <TradeAccount key={unit} state={accounts} currency={unit} value={choices[unit]} select={value => {
        setChoices({ ...choices, [unit]: value });
        setSettle(false);
        review.invalidate();
      }} />)}
    {(canSettle || settle) && <SelectField label="Cash posting date" value={settle ? "settlement" : "trade"}
      onChange={event => { setSettle(event.target.value === "settlement"); review.invalidate(); }}>
      <option value="trade">Trade date</option>
      <option value="settlement">Settlement date</option>
    </SelectField>}
    <div className="wt-review-totals" role="status">
      {selected.length - links} new · {links} matched · {entries.filter(row => row.error).length} unavailable
    </div>
    {problem && <span role="alert" className="wt-loss">{problem}</span>}
    {settle ? <span role="status" className="wt-caption">
      Update all devices before importing. Older versions cannot read trades with saved settlement dates.
      Each new cash posting needs a settlement date through today. Shares and gains still use the trade date.
    </span> : later > 0 && <span role="status" className="wt-caption">
      {later === 1 ? "1 trade settles" : later + " trades settle"} later. Cash posts on the trade date.
      Choose Settlement date to post later.
    </span>}
    {preview && <TradeCashPreview batch={preview} />}
    {preview && <Preview batch={preview} />}
    <ReviewRows review={review}>{row => <span>
      <strong>{row.name || "Row " + row.line} · {row.reference}</strong>
      {row.trade && <span className="wt-caption">{row.date}{row.time && " " + row.time.label}
        {row.exchange && " · " + row.exchange} · {row.kind === "buy" ? "Buy" : "Sell"} {row.trade.quantity}
        {" × "}{row.currency} {row.trade.price} · Fees {display(row.trade.feeMinor, row.currency)}</span>}
      {row.settlement && <span className="wt-caption">Settlement {row.settlement}</span>}
      {!row.error && !row.link && choices[row.currency] && review.checked(row) &&
        <span className="wt-caption">Cash date {settle ? row.settlement || "missing" : row.date}</span>}
      <span className="wt-caption">Row {row.line} · {row.error || row.note || "New holding"}</span>
    </span>}</ReviewRows>
  </ImportReview>;
}
