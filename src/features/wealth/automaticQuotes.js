import { decimal } from "./amounts";
import { listingFor, stockProvider } from "./stockQuotes";

export function stockListing(asset, primary) {
  if (asset.typeId !== "stocks" || !decimal(asset.shares)?.gt(0)) return "";
  return listingFor({ ...asset, currency: asset.currency || primary });
}

// Only the session closure holds the key. Never pass it to a record or snapshot.
export function createQuoteSession(key, request = fetch) {
  const provider = stockProvider(request);
  const pending = new Map();
  const started = Date.now();
  const indiaChecks = new Map();
  function lookup(listing, currency, force = false) {
    if (pending.has(listing)) return pending.get(listing).promise;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const promise = provider(listing, currency, key, controller.signal, force).finally(() => {
      clearTimeout(timer);
      pending.delete(listing);
    });
    pending.set(listing, { controller, promise });
    return promise;
  }
  function cancel() {
    pending.forEach(({ controller }) => controller.abort());
  }
  function scheduled(listing, currency, now) {
    if (!refreshWindow(currency, now)) return false;
    if (currency !== "INR") return true;
    // Allow a late close to arrive, without polling an EOD feed every 15 minutes.
    const previous = indiaChecks.get(listing);
    if (previous !== undefined && now.getTime() - previous < 3600000) return false;
    indiaChecks.set(listing, now.getTime());
    return true;
  }
  let interrupted;
  function ordered(listings) {
    const entries = [...listings];
    const start = entries.findIndex(([code]) => code === interrupted);
    return start > 0 ? entries.slice(start).concat(entries.slice(0, start)) : entries;
  }
  function retryFrom(listing) {
    interrupted = listing;
    indiaChecks.delete(listing);
  }
  return { lookup, cancel, started, scheduled, ordered, retryFrom };
}

// Regular weekday windows only. A provider can still return the previous close
// on holidays. Keep its actual observation date instead of asserting real time.
export function refreshWindow(currency, now = new Date()) {
  const india = currency === "INR";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: india ? "Asia/Kolkata" : "America/New_York",
    weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const { weekday, hour, minute } = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const minutes = Number(hour) * 60 + Number(minute);
  return !["Sat", "Sun"].includes(weekday) &&
    (india ? minutes >= 930 && minutes < 1110 : minutes >= 570 && minutes < 960);
}

export async function refreshListings(session, listings, stopped, publish, mode, now = new Date()) {
  for (const [listing, currency] of session.ordered(listings)) {
    if (stopped()) return;
    if (mode === "timer" && !session.scheduled(listing, currency, now)) continue;
    try {
      const quote = await session.lookup(listing, currency, mode === "force");
      if (!stopped()) publish(listing, quote);
    } catch (error) {
      if (stopped()) return;
      publish(listing, null);
      if (error.stop) {
        session.retryFrom(listing);
        return error.message;
      }
    }
  }
}
