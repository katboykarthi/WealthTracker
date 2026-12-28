import { useContext, useEffect, useRef, useState } from "react";
import { AutoPriceConsentCard } from "../../workflow-ui/pricing-recovery/AutoPriceConsentCard";
import { QuoteContext } from "./useStockSession";
import { stockListing } from "./automaticQuotes";
import { quoteTiming, validListing } from "./stockQuotes";

export function AutomaticPrices({ holdings, currency }) {
  const settings = useContext(QuoteContext);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  if (!settings) return null;
  const { session, prices, paused, busy, message } = settings;
  const stocks = holdings.filter(row => row.typeId === "stocks" && Number(row.shares) > 0);
  const codes = new Set(stocks.map(row => stockListing(row, currency)).filter(Boolean));
  const missing = stocks.filter(row => !stockListing(row, currency)).length;
  const failed = [...(prices?.quotes.values() || [])].filter(entry => entry.failed).length;
  function enable() {
    const value = key.trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) return setError("Enter your Twelve Data API key.");
    setError("");
    setKey("");
    settings.enable(value);
  }
  return <details>
    <summary className="wt-history-toggle">Automatic stock prices · {session ? busy ? "Refreshing" : "On" : "Off"}
      {session && (message || failed > 0) ? " · Check quotes" : ""}</summary>
    <p className="wt-caption">NSE and BSE quotes are end of day. US prices may be delayed. Requests count toward your quota.
      Visible tabs check Indian listings hourly after close and US listings every 15 minutes during market hours on weekdays.
      Use Update prices to confirm missing listings or save a reviewed price.</p>
    <AutoPriceConsentCard key={session ? "active" : "inactive"} sessionActive={Boolean(session)} sessionKey={key} keyError={error}
      onChangeSessionKey={value => { setKey(value); setError(""); }} onEnable={enable}
      onDisable={settings.disable} onRefresh={settings.refresh} onToggleListing={code => settings.toggle(code)}
      status={!session ? "off" : busy ? "loading" : failed ? "stale" : "active"}
      statusMessage={message} failedCount={failed} missingListingsCount={missing}
      listings={session ? [...codes].map(code => ({ code, paused: paused?.has(code) })) : []} />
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
