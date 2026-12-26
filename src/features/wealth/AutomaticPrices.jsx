import { useContext, useEffect, useRef, useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button } from "../../design-system/components/Controls";
import { QuoteContext } from "./useStockSession";
import { stockListing } from "./automaticQuotes";
import { quoteTiming, validListing } from "./stockQuotes";

export function AutomaticPrices({ holdings, currency }) {
  const settings = useContext(QuoteContext);
  const key = useRef(null);
  const [error, setError] = useState("");
  if (!settings) return null;
  const { session, prices, paused, busy, message } = settings;
  const stocks = holdings.filter(row => row.typeId === "stocks" && Number(row.shares) > 0);
  const codes = new Set(stocks.map(row => stockListing(row, currency)).filter(Boolean));
  const missing = stocks.filter(row => !stockListing(row, currency)).length;
  const failed = [...(prices?.quotes.values() || [])].filter(entry => entry.failed).length;
  function enable() {
    const value = key.current.value.trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) return setError("Enter your Twelve Data API key.");
    setError("");
    key.current.value = "";
    settings.enable(value);
  }
  return <details>
    <summary className="wt-history-toggle">Automatic stock prices · {session ? busy ? "Refreshing" : "On" : "Off"}
      {session && (message || failed > 0) ? " · Check quotes" : ""}</summary>
    <div className="wt-finance-preview">
    <span className="wt-caption">Twelve Data receives symbols and exchanges for your stocks and new listing lookups.
      NSE and BSE prices are end of day. US quotes may be delayed. Automatic values update totals for this session. Use Update prices to save prices.</span>
    {missing > 0 && <span className="wt-caption">{missing} missing listings. Use Update prices to confirm the exchange and symbol.</span>}
    {!session ? <>
      <label className="wt-field"><span>Twelve Data session key</span>
        <input type="password" ref={key} autoComplete="off" maxLength={128} />
      </label>
      <span className="wt-caption">The key stays in memory until sign-out, reload or switch-off.
        Requests count toward your quota. Visible tabs check Indian listings hourly after close and US listings every 15 minutes during market hours on weekdays.</span>
      {error && <span role="alert">{error}</span>}
      <Button variant="tonal" onClick={enable}>Enable automatic prices</Button>
    </> : <>
      <span role="status">{message || (failed ? failed + " unavailable. Previous prices retained." :
        busy ? "Checking prices…" : "Showing available quotes. Saved values are used otherwise.")}</span>
      <div className="wt-form-actions">
        <Button variant="tonal" disabled={busy} onClick={settings.refresh}>Refresh now</Button>
        <Button variant="text" onClick={settings.disable}>Turn off automatic prices</Button>
      </div>
      {codes.size > 0 && <details>
        <summary className="wt-history-toggle">Choose listings ({codes.size})</summary>
        {[...codes].map(code => <Checkbox key={code} checked={!paused.has(code)}
          onChange={() => settings.toggle(code)}>Refresh {code}</Checkbox>)}
      </details>}
    </>}
    </div>
  </details>;
}

export function useStockPrefill(listing, currency, setPrice) {
  const settings = useContext(QuoteContext);
  const session = settings?.paused?.has(listing) ? null : settings?.session;
  const [status, setStatus] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const manual = useRef(null);
  useEffect(() => {
    setStatus("");
    setFailed(false);
    if (manual.current !== listing) manual.current = null;
    if (!session || !validListing(listing, currency) || manual.current === listing) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setStatus("Checking " + listing + "…");
      try {
        const quote = await session.lookup(listing, currency);
        if (cancelled || manual.current === listing) return;
        setPrice(quote.price, { ...quote.observation, quoteListing: listing });
        setStatus("Twelve Data · " + listing + " · " + quote.observation.priceAsOf + " · " + quoteTiming(quote));
      } catch {
        if (!cancelled && manual.current !== listing) {
          setFailed(true);
          setStatus("Quote unavailable. Retry or enter the current price manually.");
        }
      }
    }, 650);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [session, listing, currency, setPrice, attempt]);
  function change(value, observation) {
    manual.current = listing;
    setStatus("");
    setFailed(false);
    setPrice(value, observation);
  }
  return { status, change, retry: failed ? () => setAttempt(n => n + 1) : null };
}
