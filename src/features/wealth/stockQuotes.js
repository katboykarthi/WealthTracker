import { calendarDay, localDay } from "./calendar";
import { decimal } from "./amounts";

export const exchanges = { INR: ["NSE", "BSE"], USD: ["NASDAQ", "NYSE"] };

export function validListing(listing, currency) {
  if (typeof listing !== "string" || !["INR", "USD"].includes(currency)) return false;
  const parts = listing.split(":");
  return parts.length === 2 && exchanges[currency].includes(parts[0]) &&
    /^[A-Z0-9][A-Z0-9.&_-]{0,29}$/.test(parts[1]);
}

export function listingFor(row) {
  if (validListing(row.quoteListing, row.currency)) return row.quoteListing;
  const listing = String(row.exchange || "").trim().toUpperCase() + ":" + String(row.symbol || "").trim().toUpperCase();
  return validListing(listing, row.currency) ? listing : "";
}

// Scope the cache to one dialog or opted-in session. Never put a key in a URL, a
// quote, an error message, storage, or the cache identity.
export function stockProvider(request) {
  const cache = new Map();
  let retryAt = 0;
  const stop = message => Object.assign(Error(message), { stop: true });
  const limited = () => stop("Quote limit reached. Try again later.");
  return async (listing, currency, key, signal, force = false) => {
    if (!validListing(listing, currency)) throw Error("Check the exchange and symbol.");
    if (!key || !/^[A-Za-z0-9_-]{1,128}$/.test(key)) throw stop("Check your Twelve Data key.");
    const cached = cache.get(listing);
    if (!force && cached && Date.now() - cached.time < 900000) return cached.quote;
    if (Date.now() < retryAt) throw limited();
    const [exchange, symbol] = listing.split(":");
    const params = new URLSearchParams({ symbol, exchange });
    const response = await request("https://api.twelvedata.com/quote?" + params, {
      signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
      headers: { Authorization: "apikey " + key },
    });
    const result = response.ok ? await response.json() : null;
    const status = result?.code ?? response.status;
    if (status === 429) {
      retryAt = Date.now() + Math.max(60, Number(response.headers?.get("Retry-After")) || 0) * 1000;
      throw limited();
    }
    if (status === 401) throw stop("Twelve Data rejected the key.");
    if (!response.ok || result?.status === "error" || result?.symbol !== symbol || result.exchange !== exchange ||
        result.currency !== currency || !calendarDay(result.datetime) || result.datetime > localDay() ||
        (cached && result.datetime < cached.quote.observation.priceAsOf) ||
        !decimal(result.close)?.gt(0)) throw Error("Quote unavailable or mismatched.");
    const quote = { price: String(result.close), code: listing, currency,
      observation: { priceSource: "twelvedata", priceAsOf: result.datetime, priceUpdatedAt: new Date().toISOString() } };
    cache.set(listing, { time: Date.now(), quote });
    return quote;
  };
}
