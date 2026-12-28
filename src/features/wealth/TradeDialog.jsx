import { validListing } from "./stockQuotes";
import { useMemo, useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { sanitizeInput } from "../../utils/security";
import { display } from "../accounts/book";
import { TradeAccount, TradeCashPreview } from "../accounts/TradeAccounts";
import { withTradeCash } from "../accounts/tradeCash";
import { localDay } from "./calendar";
import { correctTrade, isAction, recordAction, recordTrade, repriceStock, stockHistory } from "./trades";

const shareLabel = quantity => quantity + (String(quantity) === "1" ? " share" : " shares");
const actionLabel = row => (row.kind === "split" ? "Split " : "Bonus ") + row.count + " for " + row.per;

export function TrackedStockEditor({ stock, save, close }) {
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = repriceStock(stock, form.get("price"));
      save({ ...updated, notes: sanitizeInput(form.get("notes"), "text") });
    } catch (reason) { setError(reason.message); }
  }
  return <form className="wt-form" onSubmit={submit}>
    <strong>{stock.name} · {shareLabel(stock.shares)}</strong>
    <span className="wt-caption">Record purchases and sales in Trades to change shares and cost.</span>
    <TextField label={"Current market price (" + stock.currency + ")"} name="price"
      defaultValue={stock.cmp} inputMode="decimal" required />
    <TextField label="Notes (optional)" name="notes" defaultValue={stock.notes} maxLength={255} />
    {error && <span role="alert">{error}</span>}
    <div className="wt-form-actions">
      <Button variant="text" onClick={close}>Cancel</Button>
      <Button type="submit">Save changes</Button>
    </div>
  </form>;
}

function TradeDetails({ row, accounts }) {
  const money = amount => display(amount, row.currency);
  const event = accounts?.tradeLinks.get(row.id);
  if (isAction(row.kind)) return <div className="wt-finance-preview">
    <div>{row.date} · {actionLabel(row)}</div>
    <div>Shares <strong>{row.before} → {row.after}</strong></div>
    {row.cashMinor ? <>
      <div>Fraction settled <strong>{row.fraction} share</strong></div>
      <div>Net cash in lieu <span>{money(row.cashMinor)}</span></div>
      <div>{row.kind === "bonus" ? "Bonus cost" : "FIFO cost"} <span>{money(row.basis)}</span></div>
      <div>Realized gain / loss <strong>{money(row.gain)}</strong></div>
      {event && <span>Posted to {accounts.accounts.get(event.account).name}</span>}
      {accounts?.undone.has(row.id) && <span>Cash posting reversed</span>}
    </> : <span className="wt-caption">{row.kind === "bonus" ? "New zero-cost lot" : "Cost retained in each lot"} · No cash movement</span>}
  </div>;
  if (row.kind === "opening") return <div className="wt-finance-preview">
    <div>Opening lot <strong>{shareLabel(row.quantity)}</strong></div>
    <div>Original cost <span>{money(row.basis)}</span></div>
  </div>;
  const sale = row.kind === "sell";
  return <div className="wt-finance-preview">
    <div>{row.date} · {sale ? "Sell" : "Buy"} <strong>{shareLabel(row.quantity)}</strong></div>
    {row.broker && <span className="wt-caption">{row.broker.account} · Trade ID {row.broker.reference}</span>}
    {row.broker?.settlementDate && <span className="wt-caption">Settlement {row.broker.settlementDate}</span>}
    {event && <div>{accounts.accounts.get(event.account).name} <span>{money(event.value)}</span></div>}
    {accounts?.undone.has(row.id) && <span className="wt-caption">Cash posting reversed</span>}
    <div>Price per share <span>{row.currency} {row.price}</span></div>
    <div>Fees <span>{money(row.feeMinor)}</span></div>
    {sale ? <>
      <div>Net proceeds <span>{money(row.grossMinor - row.feeMinor)}</span></div>
      <div>FIFO cost <span>{money(row.basis)}</span></div>
      <div>Realized gain / loss <strong>{money(row.gain)}</strong></div>
    </> : <div>Purchase cost <strong>{money(row.basis)}</strong></div>}
  </div>;
}

export function TradeDialog({ stock, currency, save, close, book, accounts, saveLinked }) {
  const [account, setAccount] = useState("");
  const [listing, setListing] = useState("");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState({ currency: currency === "USD" ? "USD" : "INR", date: localDay(),
    name: "", kind: "buy", quantity: "", price: "", fee: "", count: "", per: "1", market: "", cash: "" });
  const action = isAction(draft.kind);
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");
  const money = amount => display(amount, draft.currency);
  const today = localDay();
  const { history, problem } = useMemo(() => {
    try { return { history: stock && stockHistory(stock, today) }; }
    catch (reason) { return { problem: reason.message }; }
  }, [stock, today]);
  if (problem) return <Modal title="Stock trades" onDismiss={close}><span role="alert">{problem}</span></Modal>;
  function edit(row) {
    setDraft(isAction(row.kind) ? { ...draft, kind: row.kind, date: row.date,
      count: row.count, per: row.per, market: String(stock.cmp), cash: row.cashMinor ? (row.cashMinor / 100).toFixed(2) : "" }
      : { name: stock.name, kind: row.kind, date: row.date, currency: row.currency,
      quantity: row.quantity, price: row.price, fee: (row.feeMinor / 100).toFixed(2) });
    setAccount(accounts?.tradeLinks.get(row.id)?.account || "");
    setEditing(row);
    setError("");
  }
  function field(key) {
    return { value: draft[key], onChange: event => {
      if (key === "currency" || (key === "kind" && isAction(event.target.value) !== action) ||
          (key === "cash" && !event.target.value)) setAccount("");
      setDraft({ ...draft, [key]: event.target.value });
      setError("");
    } };
  }
  function preview(event) {
    event.preventDefault();
    const name = stock?.name || sanitizeInput(draft.name, "text");
    if (!name) return setError("Enter the stock name.");
    try {
      const next = action ? recordAction(stock, { ...draft, id }, editing?.id, today)
        : editing ? correctTrade(stock, editing.id, { ...draft, id }, today)
        : recordTrade(stock, { ...draft, name, id }, today);
      if (!stock && listing.trim()) {
        const code = listing.trim().toUpperCase();
        if (!validListing(code, draft.currency)) return setError("Check the listing exchange, symbol and currency.");
        next.quoteListing = code;
      }
      const batch = withTradeCash({ reverseTrades: editing && id,
        changes: new Map(stock ? [[stock, next]] : []), additions: stock ? [] : [next] },
        book, action && !draft.cash ? {} : { [draft.currency]: account });
      setError("");
      setReview({ next, state: stockHistory(next, today), batch });
    } catch (reason) { setError(reason.message); }
  }
  async function confirm() {
    if (!review.batch.accountBook && !editing) return save(review.next);
    setBusy(true);
    try { await saveLinked(review.batch, draft.currency); }
    catch (reason) {
      setError(["tracker-conflict", "book-stale"].includes(reason.code)
        ? "Accounts or holdings changed. Close and review the updated balances."
        : reason.code === "tracker-capacity" ? "This trade exceeds profile storage."
          : reason.code === "book-invalid" ? reason.message
            : "Save unconfirmed. Check sync and retry the same trade.");
      setBusy(false);
    }
  }
  const reviewTitle = editing ? "Review correction" : action ? "Review action" : "Review trade";
  if (review) return <Modal key="review" title={reviewTitle} onDismiss={busy ? undefined : close} actions={<>
    <Button variant="text" disabled={busy || Boolean(error)} onClick={() => setReview(null)}>Back</Button>
    <Button disabled={busy || (review.batch.accountBook && book !== review.batch.reviewedBook)}
      onClick={confirm}>{busy ? "Saving…" : editing ? "Save correction" : action ? "Record action" : "Record trade"}</Button>
  </>}>
    <div className="wt-form">
      <strong>{review.next.name}</strong>
      {!stock && review.next.quoteListing && <span>Quote listing · {review.next.quoteListing}</span>}
      {editing && <span className="wt-caption">Replaces {editing.date} · {action ? actionLabel(editing)
        : editing.kind + " " + editing.quantity + " × " + editing.price}.
        Later gains are recalculated.</span>}
      <TradeDetails row={review.state.activity.find(row => row.id === id)} />
      <div className="wt-finance-preview">
        <div>{action ? "Current shares" : "Shares after trade"} <strong>{review.state.shares.toFixed()}</strong></div>
        {action && <div>Current value <strong>{money(Math.round(review.next.value * 100))}</strong></div>}
        <div>Remaining cost <span>{money(review.state.cost)}</span></div>
        <div>Total realized gain / loss <span>{money(review.state.realized)}</span></div>
      </div>
      {review.batch.accountBook ? <TradeCashPreview batch={review.batch} /> :
        <span className="wt-caption">This updates the holding only. Account balances stay unchanged.</span>}
      {error && <span role="alert">{error}</span>}
    </div>
  </Modal>;
  const title = editing ? (action ? "Correct action" : "Correct trade") : stock ? "Stock trades" : "Buy a new stock";
  return <Modal key={editing?.id || "new"} title={title}
    onDismiss={close} contentLabel="Trade details">
    <form className="wt-form" onSubmit={preview}>
      {stock ? <>
        <strong>{stock.name} · {draft.currency}</strong>
        <div className="wt-finance-preview">
          <div>Shares held <strong>{history.shares.toFixed()}</strong></div>
          <div>Remaining cost <span>{money(history.cost)}</span></div>
          {stock.avgPrice != null && <div>Average cost per share <span>{draft.currency} {stock.avgPrice}</span></div>}
          {stock.trades && <div>Total realized gain / loss <span>{money(history.realized)}</span></div>}
        </div>
        {!stock.trades && <span className="wt-caption">Existing shares and cost will form one opening lot.
          Earlier gains are unknown.</span>}
        <SelectField label="Trade type" {...field("kind")}>
          {(!editing || !action) && <><option value="buy">Buy</option><option value="sell">Sell</option></>}
          {(!editing || action) && <><option value="split">Stock split</option><option value="bonus">Bonus shares</option></>}
        </SelectField>
      </> : <>
        <span className="wt-caption">For an existing stock, use Trades on its holding. A new stock starts at its purchase price.</span>
        <TextField label="Stock name" required maxLength={255} {...field("name")} />
        <SelectField label="Trade currency" {...field("currency")}><option>INR</option><option>USD</option></SelectField>
        <TextField label="Quote listing (optional)" value={listing} maxLength={37}
          placeholder={draft.currency === "USD" ? "NASDAQ:AAPL" : "NSE:INFY"}
          hint="Automatic prices use this listing after you save. Enter your actual trade price below."
          onChange={e => { setListing(e.target.value); setError(""); }} />
      </>}
      <TextField label={action ? "Effective date" : "Trade date"} type="date" required min={editing ? undefined : history?.lastDate || undefined}
        max={today} {...field("date")} />
      {action ? <>
        <div className="wt-form-row">
          <TextField label={draft.kind === "split" ? "New shares" : "Extra shares"} inputMode="numeric" required {...field("count")} />
          <TextField label="For every" inputMode="numeric" required {...field("per")} />
        </div>
        <span className="wt-caption">{draft.kind === "split"
          ? "A 2 for 1 split replaces each share with two. Use 1 for 2 for a reverse split."
          : "A 1 for 2 bonus adds one share for every two held. Bonus shares form a new zero-cost FIFO lot."}
          {" "}Leave cash blank to keep fractional shares.</span>
        <TextField label={"Current market price (" + draft.currency + ")"} inputMode="decimal" required {...field("market")} />
        <TextField label={"Net cash in lieu (" + draft.currency + ")"} inputMode="decimal" placeholder="Optional" {...field("cash")} />
        {draft.cash && <>
          <span className="wt-caption">Enter the net amount received for the entire fractional entitlement.
            {draft.kind === "bonus" ? " Only the bonus fraction is settled at zero cost." : " The split fraction uses FIFO cost."}
            {" "}An account posting records a sale on the effective date. Update all devices before saving.</span>
          <TradeAccount state={accounts} currency={draft.currency} value={account}
            select={value => { setAccount(value); setError(""); }} />
        </>}
      </> : <>
      <div className="wt-form-row">
        <TextField label="Shares" inputMode="decimal" required {...field("quantity")} />
        <TextField label={"Price per share (" + draft.currency + ")"} inputMode="decimal" required {...field("price")} />
      </div>
      <TextField label={"Fees (" + draft.currency + ")"} inputMode="decimal" placeholder="0.00" {...field("fee")} />
      <TradeAccount state={accounts} currency={draft.currency} value={account}
        select={value => { setAccount(value); setError(""); }} />
      <span className="wt-caption">Sales use the oldest shares first (FIFO). Buy fees add to cost and sell fees reduce proceeds.
        {stock && " Trades keep the saved market price. Use Edit to update it."}</span>
      </>}
      {error && <span role="alert" className="wt-loss">{error}</span>}
      <Button type="submit">{reviewTitle}</Button>
      {history && !editing && <>
        <h3>Trade history</h3>
        {history.activity.slice().reverse().map(row => <div className="wt-finance-section" key={row.id || "opening-lot/"}>
          <TradeDetails row={row} accounts={accounts} />
          {row.broker ? <span className="wt-caption">Undo this import in Tools to correct it.</span>
            : row.id && <Button variant="tonal" onClick={() => edit(row)}>{isAction(row.kind) ? "Correct action" : "Correct trade"}</Button>}
        </div>)}
      </>}
    </form>
  </Modal>;
}
