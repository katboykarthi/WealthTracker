import { useEffect, useRef, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { useOffline } from "../../hooks/useOffline";
import { formatBalance } from "../../utils/formatting";
import { QuoteFreshness } from "./QuoteFreshness";
import { fundCode, latestFund, olderQuote, savedPriceInfo, updatePrice } from "./priceUpdates";
import { listingFor, quoteTiming, stockProvider, validListing } from "./stockQuotes";
import { isDemoActive } from "../demo/demoStore";

export default function PriceUpdateDialog({ rows, save, close }) {
  const demoMode = isDemoActive();
  const [quotes, setQuotes] = useState([]);
  const [message, setMessage] = useState("");
  const [fetching, setFetching] = useState(false);
  const [review, setReview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  const keyInput = useRef(null);
  const [stockQuote] = useState(() => stockProvider((url, options) => fetch(url, options)));
  const [listings, setListings] = useState(() => rows.map(row => row.typeId === "stocks" ? listingFor(row) : ""));
  const offline = useOffline();
  useEffect(() => () => request.current?.abort(), []);
  const blankCodes = keys => [...new Set(keys.filter((key, i) => key && !quotes[i]?.price))];
  const funds = rows.map(fundCode);
  const currency = rows[0].currency;
  const money = value => formatBalance(value, currency);
  function changeListing(index, value) {
    setListings(listings.map((listing, i) => i === index ? value.toUpperCase().trim() : listing));
    if (quotes[index]?.observation) setQuotes(quotes.map((quote, i) => i === index ? undefined : quote));
    setMessage("");
  }
  async function loadQuotes(stocks) {
    if (stocks && demoMode) return setMessage("Stock quote API keys are disabled in Demo Mode.");
    const keys = stocks ? listings : funds;
    const codes = blankCodes(keys);
    const key = stocks ? keyInput.current.value.trim() : "";
    if (stocks && !key) return setMessage("Enter your Twelve Data API key.");
    if (stocks && codes.some(code => !validListing(code, currency))) {
      return setMessage("Check each exchange and symbol, or clear the listing to skip it.");
    }
    const controller = new AbortController();
    request.current = controller;
    setFetching(true);
    setError("");
    const results = new Map();
    let note = "";
    for (const code of codes) {
      if (controller.signal.aborted) return;
      setMessage("Fetching " + (results.size + 1) + " of " + codes.length + "…");
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        results.set(code, stocks ? await stockQuote(code, currency, key, signal) : await latestFund(code, signal));
      } catch (reason) {
        if (controller.signal.aborted) return;
        if (reason.limited || reason.stop) { note = reason.message; break; }
        results.set(code, null);
      }
    }
    if (controller.signal.aborted) return;
    let count = 0, older = 0;
    const next = rows.map((row, i) => {
      const result = results.get(keys[i]);
      if (quotes[i]?.price || !result) return quotes[i];
      if (olderQuote(row.record, currency, result) || row.trades?.at(-1)?.date > result.observation.priceAsOf) {
        older++;
        return quotes[i];
      }
      count++;
      return result;
    });
    setQuotes(next);
    const failed = [...results].filter(([, result]) => !result).map(([code]) => code);
    setMessage("Updated " + count + (count === 1 ? " field. " : " fields. ") +
      (failed.length ? "Unavailable for " + failed.join(", ") + ". Check access and symbols. " : "") +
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
        <span className="wt-caption">{savedPriceInfo(after, currency).text}</span>
      </div>)}
      {error && <span role="alert">{error}</span>}
    </div>
  </Modal>;
  return <Modal key="edit" title={"Update prices · " + currency} onDismiss={close} actions={<>
    <Button variant="text" onClick={close}>Cancel</Button>
    <Button type="submit" form="prices" disabled={fetching}>Review prices</Button>
  </>}>
    <div className="wt-form">
      <span className="wt-caption">Enter today’s prices per share or unit. Leave a field blank to keep its saved price.</span>
      {rows.some(row => row.typeId === "stocks") && <details>
        <summary className="wt-history-toggle">Fetch stock quotes</summary>
        {demoMode ? (
          <span className="wt-caption" role="status">
            Twelve Data API key entry is disabled in Demo Mode. Edit stock prices manually below or sign in with Google.
          </span>
        ) : (
        <div className="wt-form">
          <span className="wt-caption">Use {currency === "USD" ? "NASDAQ:AAPL or NYSE:IBM" : "NSE:INFY or BSE:INFY"}.
            Use the provider’s listed symbol rather than a numeric BSE code. Clear a listing to skip it.
            Twelve Data receives the listings and your key. {currency === "INR" ? "NSE and BSE prices are end of day." : "US quotes may be delayed."}
            {" "}Coverage depends on your plan. Only the reviewed listing and price are saved.</span>
          {rows.map((row, i) => row.typeId === "stocks" && <TextField key={i} label={"Listing for " + row.name}
            disabled={fetching} value={listings[i]} autoComplete="off" spellCheck={false} maxLength={38}
            onChange={event => changeListing(i, event.target.value)} />)}
          <TextField label="Twelve Data API key" type="password" ref={keyInput}
            autoComplete="off" disabled={fetching} />
          <Button variant="tonal" disabled={fetching || !blankCodes(listings).length}
            onClick={() => loadQuotes(true)}>Fetch stock prices</Button>
        </div>
        )}
      </details>}
      {rows.some(fundCode) && <>
        <Button variant="tonal" disabled={fetching || !blankCodes(funds).length} onClick={() => loadQuotes(false)}>Fetch fund NAVs</Button>
        <span className="wt-caption">Optional read-only lookup: sends scheme codes to MFapi.in to fill blank fields (no user data sent). NAVs can be delayed.</span>
      </>}
      {message && <span role="status">{message}</span>}
      <form id="prices" className="wt-form" onSubmit={preview}>
      {rows.map((row, i) => <div key={i}>
        <TextField label={row.name} inputMode="decimal" value={quotes[i]?.price ?? ""}
          disabled={fetching} placeholder={String(row.cmp ?? "")}
          onChange={event => {
            const next = quotes.slice();
            next[i] = { price: event.target.value };
            setQuotes(next);
            setError("");
          }} />
        <span className="wt-caption">{fundCode(row) && "Scheme #" + fundCode(row) + " · "}Saved {row.record.cmp ?? "—"} · {row.note}</span>
        {quotes[i]?.observation && (() => {
          const quote = quotes[i];
          const isStock = row.typeId === "stocks";
          const [exchange = "", symbol = ""] = isStock ? String(quote.code || "").split(":") : [];
          const freshness = isStock ? (currency === "INR" ? "previous_close" : "delayed") : "previous_close";
          const source = isStock ? "Twelve Data" : "mfapi.in · daily NAV";
          const note = isStock ? quoteTiming(quote) : "Mutual fund NAV is published daily";
          const quotedAt = quote.quotedAt ? quote.observation.priceAsOf + " (" + quote.quotedAt.slice(11, 16) + " UTC)" : quote.observation.priceAsOf;
          return <QuoteFreshness freshness={freshness} source={source} exchange={exchange} symbol={symbol}
            quotedAt={quotedAt} priceLabel={money(quote.price)} note={note} offline={offline} />;
        })()}
      </div>)}
      {error && <span role="alert">{error}</span>}
      </form>
    </div>
  </Modal>;
}
