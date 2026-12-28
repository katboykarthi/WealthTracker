import { calendarDay } from "./identity";

export const scales = Object.freeze({ INR: 2, USD: 2, EUR: 2, GBP: 2, AED: 2, SGD: 2, AUD: 2, CAD: 2, JPY: 0, KWD: 3 });

function check(condition, message) {
  if (!condition) throw Object.assign(Error(message), { code: "book-invalid" });
}

export function accountLocale(currency) {
  return currency === "INR" ? "en-IN" : "en-US";
}

function decimal(value, places, locale) {
  const digits = (value < 0n ? -value : value).toString().padStart(places + 1, "0");
  const whole = places ? digits.slice(0, -places) : digits;
  const grouped = locale ? BigInt(whole).toLocaleString(locale) : whole;
  return (value < 0n ? "-" : "") + grouped + (places ? "." + digits.slice(-places) : "");
}

export function rateRatio(rate) {
  const parts = typeof rate === "string" && /^(\d{1,12})(?:\.(\d{1,18}))?$/.exec(rate);
  check(parts, "Enter a positive exchange rate with up to 18 decimal places.");
  const fraction = parts[2] || "";
  const factor = BigInt(parts[1] + fraction);
  check(factor > 0n, "Enter a positive exchange rate.");
  return { factor, decimals: fraction.length };
}

// Quote in receiving currency per one sending unit. Keep the full product
// until rounding half up once, then record rounded minus exact in major units.
export function conversion(sent, from, to, rate) {
  check(Number.isSafeInteger(sent) && sent > 0 && Object.hasOwn(scales, from) &&
    Object.hasOwn(scales, to) && from !== to, "Choose two currencies and a positive amount.");
  const { factor, decimals } = rateRatio(rate);
  const places = scales[from] + decimals;
  const divisor = 10n ** BigInt(places);
  const product = BigInt(sent) * factor * 10n ** BigInt(scales[to]);
  const rounded = (product + divisor / 2n) / divisor;
  check(rounded <= BigInt(Number.MAX_SAFE_INTEGER), "The converted amount is too large.");
  const difference = rounded * divisor - product;
  const residual = decimal(difference, places + scales[to]).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  return { quotedMinor: Number(rounded), residual };
}

export function quote(sent, from, to, rate, source, date, latest) {
  check(typeof source === "string" && source.trim() && source.length <= 80, "Enter the rate source.");
  check(calendarDay(date) && date <= latest, "Choose a rate date on or before the last posting date.");
  return { from, to, rate, source: source.trim(), date, ...conversion(sent, from, to, rate) };
}

// Aggregate separately. Several individually safe balances can overflow Number.
export function currencyBalances(accounts, { grouped = false } = {}) {
  const totals = new Map();
  for (const { archived, currency, balance } of accounts) {
    if (archived) continue;
    totals.set(currency, (totals.get(currency) ?? 0n) + BigInt(balance));
  }
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([currency, value]) =>
    ({ currency, amount: decimal(value, scales[currency], grouped && accountLocale(currency)) }));
}
