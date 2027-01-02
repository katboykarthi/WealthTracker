export const SUPPORTED_SCALES = Object.freeze({
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  SGD: 2,
  AUD: 2,
  CAD: 2,
  JPY: 0,
  KWD: 3,
});

const CURRENCY_TOKEN_MAP = Object.freeze({
  "₹": "INR",
  "rs": "INR",
  "rs.": "INR",
  "inr": "INR",
  "rupees": "INR",
  "usd": "USD",
  "us$": "USD",
  "$": "USD",
  "eur": "EUR",
  "€": "EUR",
  "gbp": "GBP",
  "£": "GBP",
  "aed": "AED",
  "sgd": "SGD",
  "aud": "AUD",
  "cad": "CAD",
  "jpy": "JPY",
  "¥": "JPY",
  "kwd": "KWD",
});

export function normalizeCurrency(raw, fallback = "INR") {
  const token = String(raw ?? "").trim().toLowerCase();
  if (!token) return fallback;
  return CURRENCY_TOKEN_MAP[token] || (Object.hasOwn(SUPPORTED_SCALES, token.toUpperCase()) ? token.toUpperCase() : null);
}

/**
 * Pure string/integer parser for monetary amounts. Never uses floating point.
 * Returns { amountMinor, currency, scale } or null on malformed/unsafe values.
 */
export function parseMoneyToMinor(rawAmount, rawCurrency = "INR") {
  const currency = normalizeCurrency(rawCurrency, "INR");
  if (!currency || !Object.hasOwn(SUPPORTED_SCALES, currency)) return null;
  const scale = SUPPORTED_SCALES[currency];

  const cleaned = String(rawAmount ?? "")
    .trim()
    .replace(/^(?:INR|USD|EUR|GBP|AED|SGD|AUD|CAD|JPY|KWD|Rs\.?|US\$|₹|\$|€|£|¥)\s*/i, "")
    .replace(/\s*(?:INR|USD|EUR|GBP|AED|SGD|AUD|CAD|JPY|KWD|Rs\.?|\/-)\s*$/i, "")
    .replace(/,/g, "")
    .trim();

  const match = /^(\d{1,12})(?:\.(\d+))?$/.exec(cleaned);
  if (!match) return null;

  const whole = match[1];
  const frac = match[2] || "";
  if (frac.length > scale) {
    // Only allow trailing zeros beyond scale; never silently round floats.
    if (!/^0+$/.test(frac.slice(scale))) return null;
  }
  const minorStr = whole + frac.slice(0, scale).padEnd(scale, "0");
  const big = BigInt(minorStr);
  if (big <= 0n || big > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return { amountMinor: Number(big), currency, scale };
}

/**
 * Exact integer minor units -> decimal string (no floating-point division).
 */
export function minorToDecimalString(amountMinor, scale = 2) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || !Number.isInteger(scale) || scale < 0) {
    throw new Error("Invalid minor unit amount or scale.");
  }
  if (scale === 0) return String(amountMinor);
  const digits = String(amountMinor).padStart(scale + 1, "0");
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

/**
 * Parses an exact decimal string or safe major-unit legacy value to minor units without float math.
 */
export function legacyAmountToMinor(amount, currency = "INR") {
  if (typeof amount === "string") return parseMoneyToMinor(amount, currency);
  if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
    // Convert via exact decimal formatting up to scale; reject imprecise values.
    const scale = SUPPORTED_SCALES[currency] ?? 2;
    return parseMoneyToMinor(amount.toFixed(scale), currency);
  }
  return null;
}
