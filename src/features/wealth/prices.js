import { calendarDay, localDay } from "./calendar";
import { sameNumber } from "./amounts";

const pricedTypes = new Set(["stocks", "mutual_funds", "gold", "crypto"]);

function timestampDay(raw) {
  if (calendarDay(raw)) return raw;
  if (typeof raw !== "string" || !raw.includes("T")) return null;
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? localDay(date) : null;
}

export function priceFields(original, price, observation) {
  if (observation) return observation;
  const previous = original?.holdingType === "physical" ? original.pricePerGram : original?.cmp;
  if (previous != null && sameNumber(price, previous)) return {};
  const now = new Date();
  return { priceSource: "manual", priceAsOf: localDay(now), priceUpdatedAt: now.toISOString() };
}

export function priceInfo(asset, today) {
  if (!pricedTypes.has(asset.typeId)) return null;
  const source = asset.priceSource ?? (asset.holdingImport || asset.source === "angelone" ? "statement" : "legacy");
  const observed = source === "statement" ? asset.holdingImport?.report?.asOf : asset.priceAsOf;
  const day = source === "legacy" ? timestampDay(asset.priceUpdatedAt) : calendarDay(observed) ? observed : null;
  const label = source === "twelvedata" ? "Twelve Data · " + asset.quoteListing
    : source === "manual" ? "Manual price" : source === "mfapi" ? "Fund NAV (mfapi.in · daily)"
    : source === "statement" ? "Imported value" : source === "cache" ? "Cached price"
      : source === "trade" ? "Trade price" : "Recorded price";
  const timing = source === "twelvedata" && typeof asset.quoteListing === "string"
    ? (asset.quoteListing.startsWith("NSE:") || asset.quoteListing.startsWith("BSE:")
      ? "end of day" : asset.quoteListing.startsWith("NASDAQ:") || asset.quoteListing.startsWith("NYSE:")
        ? "may be delayed" : "")
    : "";
  if (!day || day > today) return { day: null, review: true, text: [label, timing, "date unknown"].filter(Boolean).join(" · ") };
  const age = (calendarDay(today) - calendarDay(day)) / 86400000;
  const review = age > 7;
  return { review, day, text: [label, day, timing, review ? "stale" : ""].filter(Boolean).join(" · ") };
}

export function cacheObservation(date) {
  return { priceSource: "cache", priceAsOf: localDay(date), priceUpdatedAt: date.toISOString() };
}

export function navObservation(raw) {
  const date = String(raw ?? "").replace(/^(\d{2})-(\d{2})-(\d{4})$/, "$3-$2-$1");
  return { priceSource: "mfapi", priceAsOf: calendarDay(date) ? date : null, priceUpdatedAt: new Date().toISOString() };
}
