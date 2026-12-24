import { useMemo, useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { sanitizeInput } from "../../utils/security";
import { display } from "../accounts/book";
import { TradeAccount, TradeCashPreview } from "../accounts/TradeAccounts";
import { withTradeCash } from "../accounts/tradeCash";
import { localDay } from "./calendar";
import { correctTrade, recordTrade, repriceStock, stockHistory } from "./trades";

const shareLabel = quantity => quantity + (String(quantity) === "1" ? " share" : " shares");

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
  if (row.kind === "opening") return <div className="wt-finance-preview">
    <div>Opening lot <strong>{shareLabel(row.quantity)}</strong></div>
    <div>Original cost <span>{money(row.basis)}</span></div>
  </div>;
  const sale = row.kind === "sell";
  const event = accounts?.tradeLinks.get(row.id);
  return <div className="wt-finance-preview">
    <div>{row.date} · {sale ? "Sell" : "Buy"} <strong>{shareLabel(row.quantity)}</strong></div>
    {row.broker && <span className="wt-caption">{row.broker.account} · Trade ID {row.broker.reference}</span>}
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
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState({ currency: currency === "USD" ? "USD" : "INR", date: localDay(),
    name: "", kind: "buy", quantity: "", price: "", fee: "" });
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
    setDraft({ name: stock.name, kind: row.kind, date: row.date, currency: row.currency,
      quantity: row.quantity, price: row.price, fee: (row.feeMinor / 100).toFixed(2) });
    setAccount(accounts?.tradeLinks.get(row.id)?.account || "");
    setEditing(row);
    setError("");
  }
  function field(key) {
    return { value: draft[key], onChange: event => {
      if (key === "currency") setAccount("");
      setDraft({ ...draft, [key]: event.target.value });
      setError("");
    } };
  }
  function preview(event) {
    event.preventDefault();
    const name = stock?.name || sanitizeInput(draft.name, "text");
    if (!name) return setError("Enter the stock name.");
    try {
      const next = editing ? correctTrade(stock, editing.id, { ...draft, id }, today)
        : recordTrade(stock, { ...draft, name, id }, today);
      const batch = withTradeCash({ reverseTrades: editing && id,
        changes: new Map(stock ? [[stock, next]] : []), additions: stock ? [] : [next] },
        book, { [draft.currency]: account });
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
  if (review) return <Modal key="review" title={editing ? "Review correction" : "Review trade"} onDismiss={busy ? undefined : close} actions={<>
    <Button variant="text" disabled={busy || Boolean(error)} onClick={() => setReview(null)}>Back</Button>
    <Button disabled={busy || (review.batch.accountBook && book !== review.batch.reviewedBook)}
      onClick={confirm}>{busy ? "Saving…" : editing ? "Save correction" : "Record trade"}</Button>
  </>}>
    <div className="wt-form">
      <strong>{review.next.name}</strong>
      {editing && <span className="wt-caption">Replaces {editing.date} · {editing.kind} {editing.quantity} × {editing.price}.
        Later gains are recalculated.</span>}
      <TradeDetails row={review.state.activity.find(row => row.id === id)} />
      <div className="wt-finance-preview">
        <div>Shares after trade <strong>{review.state.shares.toFixed()}</strong></div>
        <div>Remaining cost <span>{money(review.state.cost)}</span></div>
        <div>Total realized gain / loss <span>{money(review.state.realized)}</span></div>
      </div>
      {review.batch.accountBook ? <TradeCashPreview batch={review.batch} /> :
        <span className="wt-caption">This updates the holding only. Account balances stay unchanged.</span>}
      {error && <span role="alert">{error}</span>}
    </div>
  </Modal>;
  return <Modal key={editing?.id || "new"} title={editing ? "Correct trade" : stock ? "Stock trades" : "Buy a new stock"}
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
          <option value="buy">Buy</option><option value="sell">Sell</option>
        </SelectField>
      </> : <>
        <span className="wt-caption">For an existing stock, use Trades on its holding. A new stock starts at its purchase price.</span>
        <TextField label="Stock name" required maxLength={255} {...field("name")} />
        <SelectField label="Trade currency" {...field("currency")}><option>INR</option><option>USD</option></SelectField>
      </>}
      <TextField label="Trade date" type="date" required min={editing ? undefined : history?.lastDate || undefined}
        max={today} {...field("date")} />
      <div className="wt-form-row">
        <TextField label="Shares" inputMode="decimal" required {...field("quantity")} />
        <TextField label={"Price per share (" + draft.currency + ")"} inputMode="decimal" required {...field("price")} />
      </div>
      <TextField label={"Fees (" + draft.currency + ")"} inputMode="decimal" placeholder="0.00" {...field("fee")} />
      <TradeAccount state={accounts} currency={draft.currency} value={account}
        select={value => { setAccount(value); setError(""); }} />
      <span className="wt-caption">Sales use the oldest shares first (FIFO). Buy fees add to cost and sell fees reduce proceeds.
        {stock && " Trades keep the saved market price. Use Edit to update it."}</span>
      {error && <span role="alert" className="wt-loss">{error}</span>}
      <Button type="submit">{editing ? "Review correction" : "Review trade"}</Button>
      {history && !editing && <>
        <h3>Trade history</h3>
        {history.activity.slice().reverse().map(row => <div className="wt-finance-section" key={row.id || "opening-lot/"}>
          <TradeDetails row={row} accounts={accounts} />
          {row.broker ? <span className="wt-caption">Undo this import in Tools to correct it.</span>
            : row.id && <Button variant="tonal" onClick={() => edit(row)}>Correct trade</Button>}
        </div>)}
      </>}
    </form>
  </Modal>;
}
