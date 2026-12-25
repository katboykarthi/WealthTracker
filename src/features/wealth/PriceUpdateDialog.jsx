import { useEffect, useRef, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { formatBalance } from "../../utils/formatting";
import { fundCode, latestFund, updatePrice } from "./priceUpdates";
import { priceInfo } from "./prices";
import { localDay } from "./calendar";

export default function PriceUpdateDialog({ rows, save, close }) {
  const [quotes, setQuotes] = useState([]);
  const [message, setMessage] = useState("");
  const [fetching, setFetching] = useState(false);
  const [review, setReview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const codes = [...new Set(rows.map((row, i) => !quotes[i]?.price && fundCode(row)).filter(Boolean))];
  const currency = rows[0].currency;
  const money = value => formatBalance(value, currency);
  async function fetchFunds() {
    const controller = new AbortController();
    request.current = controller;
    setFetching(true);
    setError("");
    const results = new Map();
    let note = "";
    for (const code of codes) {
      if (controller.signal.aborted) return;
      setMessage("Fetching NAV " + (results.size + 1) + " of " + codes.length + "…");
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        results.set(code, await latestFund(code, signal));
      } catch (reason) {
        if (controller.signal.aborted) return;
        if (reason.limited) { note = reason.message; break; }
        results.set(code, null);
      }
    }
    if (controller.signal.aborted) return;
    let count = 0, older = 0;
    const next = rows.map((row, i) => {
      const result = results.get(fundCode(row));
      if (quotes[i]?.price || !result) return quotes[i];
      const prior = priceInfo(row.record, localDay())?.day;
      if (prior && result.observation.priceAsOf < prior) {
        older++;
        return quotes[i];
      }
      count++;
      return result;
    });
    setQuotes(next);
    setMessage("Updated " + count + (count === 1 ? " field. " : " fields. ") +
      (older ? "Skipped " + older + " older quotes. " : "") + note);
    setFetching(false);
  }
  function preview(event) {
    event.preventDefault();
    const changes = new Map();
    const now = new Date();
    for (const [i, row] of rows.entries()) {
      if (!quotes[i]?.price.trim()) continue;
      try { changes.set(row.record, updatePrice(row, quotes[i], now)); }
      catch (reason) { return setError(row.name + " · " + reason.message); }
    }
    if (!changes.size) return setError("Enter at least one price.");
    setError("");
    setReview({ changes, additions: [] });
  }
  async function confirm() {
    setSaving(true);
    try { await save(review); close(); }
    catch (reason) {
      setError(reason.code === "tracker-conflict" ? "Holdings changed. Close and review the latest prices."
        : "Prices unconfirmed. Check sync and retry.");
      setSaving(false);
    }
  }
  if (review) return <Modal key="review" title="Review prices" onDismiss={saving ? undefined : close} actions={<>
    <Button variant="text" disabled={saving || Boolean(error)} onClick={() => setReview(null)}>Back</Button>
    <Button disabled={saving} onClick={confirm}>Save prices</Button>
  </>}>
    <div className="wt-form">
      {[...review.changes].map(([before, after], i) => <div className="wt-finance-preview" key={i}>
        <div>{before.name}</div>
        <div>Price <span>{before.cmp ?? "—"} → {after.cmp}</span></div>
        <div>Value <strong>{money(before.value)} → {money(after.value)}</strong></div>
        <span className="wt-caption">{priceInfo(after, localDay()).text}</span>
      </div>)}
      {error && <span role="alert">{error}</span>}
    </div>
  </Modal>;
  return <Modal key="edit" title={"Update prices · " + currency} onDismiss={close} actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button type="submit" form="prices" disabled={fetching}>Review prices</Button>
  </>}>
    <form id="prices" className="wt-form" onSubmit={preview}>
      <span className="wt-caption">Enter today’s prices per share or unit. Leave a field blank to keep its saved price.</span>
      {rows.some(fundCode) && <>
        <Button variant="tonal" disabled={fetching || !codes.length} onClick={fetchFunds}>Fetch fund NAVs</Button>
        <span className="wt-caption">Sends scheme codes to MFapi.in to fill blank fields. NAVs can be delayed.</span>
        <span role="status">{message}</span>
      </>}
      {rows.map((row, i) => <div key={i}>
        <TextField label={row.name} inputMode="decimal" value={quotes[i]?.price ?? ""}
          disabled={fetching} placeholder={String(row.cmp ?? "")}
          onChange={event => {
            const next = quotes.slice();
            next[i] = { price: event.target.value };
            setQuotes(next);
            setError("");
          }} />
        <span className="wt-caption">{fundCode(row) && "Scheme #" + fundCode(row) + " · "}Saved {row.cmp ?? "—"} · {row.note}</span>
        {quotes[i]?.observation && <span className="wt-caption">Fetched NAV · {quotes[i].observation.priceAsOf}</span>}
      </div>)}
      {error && <span role="alert">{error}</span>}
    </form>
  </Modal>;
}
