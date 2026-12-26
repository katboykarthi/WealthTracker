import { rateRatio } from "../accounts/fx";
import { calendarDay } from "./calendar";

const endpoint = "https://api.frankfurter.dev/v2/providers/ecb/";
const dayMs = 86400000;

// Use a fixed range so even the dates of a person's trades stay local.
export function referenceProvider(request) {
  const cache = new Map();
  return async function rates(day, { history = false, refresh = false, signal } = {}) {
    const path = history ? "rates?base=USD&quotes=INR&from=1999-01-01" : "rate/usd/inr";
    const cached = cache.get(path);
    if (!refresh && cached?.day === day && Date.now() < cached.expires) return cached.value;
    const response = await request(endpoint + path, {
      signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
    });
    if (!response.ok) throw Error("Exchange rates unavailable.");
    const data = await response.json();
    const rows = history ? data : [data];
    if (!Array.isArray(rows) || !rows.length) throw Error("Missing exchange rates.");
    const byDate = new Map();
    for (const row of rows) {
      if (row?.base !== "USD" || row.quote !== "INR" || !calendarDay(row.date) || row.date > day ||
          byDate.has(row.date) || typeof row.rate !== "number") throw Error("Invalid exchange rate.");
      const rate = String(row.rate);
      rateRatio(rate);
      byDate.set(row.date, rate);
    }
    if (!history && calendarDay(day) - calendarDay(data.date) > 7 * dayMs) throw Error("Outdated rate.");
    const value = history ? byDate : {
      date: data.date, rate: byDate.get(data.date), source: "ECB via Frankfurter", automatic: true,
    };
    cache.set(path, { value, day, expires: Date.now() + 900000 });
    return value;
  };
}

export const referenceRates = referenceProvider((url, options) => fetch(url, options));

export function rateOnOrBefore(rates, date) {
  const day = calendarDay(date);
  if (!day) return null;
  for (let i = 0; i <= 7; i++) {
    const asOf = new Date(day - i * dayMs).toISOString().slice(0, 10);
    if (rates.has(asOf)) return { date, asOf, rate: rates.get(asOf) };
  }
  return null;
}
