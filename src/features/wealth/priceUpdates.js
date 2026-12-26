import { decimal, minor, moneyFields, storedDecimal } from "./amounts";
import { calendarDay, localDay } from "./calendar";
import { navObservation, priceInfo } from "./prices";
import { repriceStock } from "./trades";
import { exchangeDay, validListing } from "./stockQuotes";

export function priceCandidates(assets) {
  return assets.filter(row => ["INR", "USD"].includes(row.currency) &&
    ((row.typeId === "stocks" && decimal(row.shares)?.gt(0)) ||
    (row.typeId === "mutual_funds" && decimal(row.units)?.gt(0))));
}

export function fundCode(row) {
  const code = String(row.schemeCode || row.symbol || "");
  return row.currency === "INR" && row.typeId === "mutual_funds" && /^\d{1,12}$/.test(code) ? code : null;
}

// Keep only public scheme data in memory. A throttled batch stops issuing
// requests and retains any earlier results for review.
export function fundProvider(request) {
  const cache = new Map();
  let retryAt = 0;
  return async (code, signal) => {
    if (!/^\d{1,12}$/.test(code)) throw Error("Invalid scheme code.");
    const cached = cache.get(code);
    if (cached && Date.now() - cached.time < 900000) return cached.quote;
    const limited = () => Object.assign(Error("NAV limit reached. Try again later."), { limited: true });
    if (Date.now() < retryAt) throw limited();
    const response = await request("https://api.mfapi.in/mf/" + code + "/latest", {
      signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    });
    if (response.status === 429) {
      retryAt = Date.now() + Math.max(60, Number(response.headers?.get("Retry-After")) || 0) * 1000;
      throw limited();
    }
    if (!response.ok) throw Error("NAV unavailable.");
    const result = await response.json();
    const item = result?.data?.[0];
    const observation = navObservation(item?.date);
    if (String(result?.meta?.scheme_code) !== code || !decimal(item?.nav)?.gt(0) ||
        !observation.priceAsOf || observation.priceAsOf > localDay()) throw Error("Invalid fund quote.");
    const quote = { price: String(item.nav), code, observation };
    cache.set(code, { time: Date.now(), quote });
    return quote;
  };
}

export const latestFund = fundProvider((url, options) => fetch(url, options));

// Check the saved observation in its own calendar, independently of the
// incoming quote. A local edit can be one day ahead of the US exchange.
export function savedPriceInfo(record, currency, now = new Date()) {
  const day = record.priceSource === "twelvedata" ? exchangeDay(currency, now) : localDay(now);
  return priceInfo(record, day);
}

export function olderQuote(record, currency, quote, now = new Date()) {
  const saved = savedPriceInfo(record, currency, now)?.day;
  const previous = quote.observation.priceSource !== "manual" && record.priceSource === "manual" && calendarDay(record.priceAsOf) ? record.priceAsOf : saved;
  if (previous && quote.observation.priceAsOf < previous) return true;
  // A fetch timestamp says nothing about when the provider sampled the price.
  return record.priceSource === "manual" && Boolean(quote.quotedAt) && Date.parse(quote.quotedAt) < Date.parse(record.priceUpdatedAt);
}

export function updatePrice(row, quote, now = new Date()) {
  const record = row.record;
  const today = localDay(now);
  const price = decimal(quote.price);
  if (!price?.gt(0)) throw Error("Enter a positive price.");
  const observation = quote.observation ? { priceSource: quote.observation.priceSource,
    priceAsOf: quote.observation.priceAsOf, priceUpdatedAt: quote.observation.priceUpdatedAt }
    : { priceSource: "manual", priceAsOf: today, priceUpdatedAt: now.toISOString() };
  const day = observation.priceAsOf;
  if (record.monthlyPlan?.payments.some(payment => payment.date > day)) {
    throw Error("NAV predates the latest SIP payment.");
  }
  if (observation.priceSource === "twelvedata") {
    if (row.typeId !== "stocks" || quote.currency !== row.currency || !validListing(quote.code, row.currency)) {
      throw Error("Check the stock and currency.");
    }
    if (record.trades?.at(-1)?.date > day) throw Error("Quote predates the latest stock activity.");
    observation.quoteListing = quote.code;
  } else if (quote.observation && (!quote.code || quote.code !== fundCode(row) || observation.priceSource !== "mfapi")) {
    throw Error("Check the scheme and currency.");
  }
  const maxDay = observation.priceSource === "twelvedata" ? exchangeDay(row.currency, now) : today;
  if (!calendarDay(day) || day > maxDay || olderQuote(record, row.currency, { observation, quotedAt: quote.quotedAt }, now)) {
    throw Error("Check the quote date. Keep the newer value.");
  }
  if (record.trades) return { ...repriceStock(record, quote.price), ...observation };
  const units = decimal(record.typeId === "stocks" ? record.shares : record.units);
  const value = units && minor(units.times(price));
  if (!value) throw Error("Check the units and price. Value must be at least 0.01 and within range.");
  const cmp = storedDecimal(price);
  const { pnl, pnlPct } = moneyFields(value, row.costMinor);
  return { ...record, cmp: Number.isInteger(cmp) && !Number.isSafeInteger(cmp) ? price.toFixed() : cmp,
    value: value / 100, pnl, pnlPct: Math.abs(pnlPct) > Number.MAX_SAFE_INTEGER ? null : pnlPct, ...observation };
}
