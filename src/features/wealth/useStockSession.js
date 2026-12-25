import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createQuoteSession, refreshListings, stockListing } from "./automaticQuotes";

export const QuoteContext = createContext(null);

export function useStockSession(owner, assets, currency) {
  const [config, configure] = useState(null);
  const [state, setState] = useState(null);
  const refreshNow = useRef(null);
  const session = owner && owner === config?.owner ? config.session : null;
  const enable = useCallback(key => {
    configure({ owner, session: createQuoteSession(key), paused: new Set() });
  }, [owner]);
  const disable = useCallback(() => configure(null), []);
  useEffect(() => {
    if (!session) {
      configure(null);
      setState(null);
    }
    return () => session?.cancel();
  }, [session]);

  const listings = useMemo(() => {
    const result = new Map();
    if (session) for (const asset of assets) {
      const code = stockListing(asset, currency);
      if (code && !config.paused.has(code)) result.set(code, asset.currency || currency);
    }
    return result;
  }, [session, config, assets, currency]);

  useEffect(() => {
    if (!session) return;
    let stopped = false;
    let busy = false;
    const update = change => setState(prev => {
      const current = prev?.session === session ? prev : { session, quotes: new Map() };
      return { ...current, ...change(current) };
    });
    async function refresh(mode) {
      if (busy || stopped || document.hidden) return;
      busy = true;
      update(() => ({ busy: true, message: "" }));
      const message = await refreshListings(session, listings, () => stopped || document.hidden, (code, quote) => {
        update(current => {
          const quotes = new Map(current.quotes);
          quotes.set(code, { quote: quote || quotes.get(code)?.quote, failed: !quote });
          return { quotes };
        });
      }, mode);
      busy = false;
      if (!stopped) update(() => ({ busy: false, message }));
    }
    refreshNow.current = () => refresh("force");
    const resume = () => refresh("resume");
    const timer = setInterval(() => refresh("timer"), 15 * 60 * 1000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    refresh("resume");
    return () => {
      stopped = true;
      refreshNow.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [listings, session]);

  const current = session && state?.session === session ? state : null;
  const prices = useMemo(() => {
    if (!current?.quotes) return null;
    const quotes = new Map();
    for (const code of listings.keys()) {
      const item = current.quotes.get(code);
      if (item) quotes.set(code, item);
    }
    return { quotes, started: session.started };
  }, [current?.quotes, listings, session]);

  return { session, enable, disable, prices, busy: current?.busy, message: current?.message,
    paused: config?.paused,
    toggle(code) {
      const paused = new Set(config.paused);
      if (paused.has(code)) paused.delete(code);
      else paused.add(code);
      configure({ ...config, paused });
    },
    refresh() { refreshNow.current?.(); },
  };
}
