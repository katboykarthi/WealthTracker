import { calendarDay, localDay } from "./calendar";
import { priceInfo } from "./prices";
import { stockHistory } from "./trades";
import { tradeAmount } from "../accounts/book";
import { conversion } from "../accounts/fx";
import { rateOnOrBefore } from "./referenceRates";

const year = 365 * 86400000;
const unavailable = reason => ({ reason, xirr: null, cagr: null });

// Combine same-day cash in minor units before solving. With one change of
// sign, discounting relative to the first receipt gives a monotone function.
export function annualReturns(flows) {
  const grouped = new Map();
  for (const { date, amount } of flows) {
    const total = (grouped.get(date) ?? 0) + amount;
    if (!calendarDay(date) || !Number.isSafeInteger(amount) || !Number.isSafeInteger(total)) {
      return unavailable("Check dates and amounts.");
    }
    grouped.set(date, total);
  }
  const rows = [...grouped].filter(([, amount]) => amount !== 0).sort(([a], [b]) => a.localeCompare(b));
  const firstReceipt = rows.findIndex(([, amount]) => amount > 0);
  if (rows.length < 2 || firstReceipt < 1) return unavailable("Needs an investment and a later positive value.");
  if (rows.slice(firstReceipt).some(([, amount]) => amount < 0)) {
    return unavailable("Payments change direction more than once. XIRR may be ambiguous.");
  }
  const start = rows[0][0];
  const end = rows.at(-1)[0];
  const pivot = calendarDay(rows[firstReceipt][0]);
  const terms = rows.map(([day, amount]) => ({ amount, years: (pivot - calendarDay(day)) / year }));
  // Bisect log(1 + rate) to keep all candidate rates above -100%.
  const npv = log => terms.reduce((sum, term) => sum + term.amount * Math.exp(log * term.years), 0);
  let low = -25, high = 25;
  if (npv(low) < 0 || npv(high) > 0) return unavailable("Annualized return is outside the display range.");
  for (let i = 0; i < 90; i++) {
    const middle = (low + high) / 2;
    if (npv(middle) > 0) low = middle;
    else high = middle;
  }
  const xirr = Math.expm1((low + high) / 2);
  const duration = (calendarDay(end) - calendarDay(start)) / year;
  const cagr = rows.length === 2 ? Math.expm1(Math.log(rows[1][1] / -rows[0][1]) / duration) : null;
  return { start, end, xirr, cagr, short: duration < 1 };
}

function position(asset, day) {
  const stock = asset.record;
  if (!stock.trades?.length || stock.trades[0].kind === "opening") {
    return unavailable("Missing dated purchases for the opening shares.");
  }
  const state = stockHistory(stock, day);
  const flows = state.activity.filter(row => ["buy", "sell"].includes(row.kind)).map(row => ({
    date: row.date, amount: tradeAmount(row.kind, row.grossMinor, row.feeMinor),
  }));
  let priceDay;
  if (state.shares.gt(0)) {
    const quote = priceInfo(stock, day);
    if (quote.review || quote.day < state.lastDate || asset.amountMinor == null) {
      return unavailable("Update the price after the latest activity.");
    }
    priceDay = quote.day;
    flows.push({ date: day, amount: asset.amountMinor });
  }
  return { ...annualReturns(flows), priceDay, flows };
}

export function stockPerformance(assets, currency, day = localDay()) {
  const rows = assets.filter(row => row.typeId === "stocks" && row.currency === currency).map(asset => {
    try { return { name: asset.name, ...position(asset, day) }; }
    catch { return { name: asset.name, ...unavailable("Check this holding’s trade history.") }; }
  });
  const included = rows.filter(row => row.flows);
  const result = annualReturns(included.flatMap(row => row.flows));
  return { ...result, rows, included: included.length, day, currency };
}

export function combinedStockPerformance(assets, rates, day = localDay()) {
  const inr = stockPerformance(assets, "INR", day);
  const usd = stockPerformance(assets, "USD", day);
  const rows = [...inr.rows, ...usd.rows];
  const report = { included: inr.included + usd.included, rows, day };
  const flows = inr.rows.flatMap(row => row.flows || []);
  const dollars = new Map();
  for (const { date, amount } of usd.rows.flatMap(row => row.flows || [])) {
    dollars.set(date, (dollars.get(date) || 0n) + BigInt(amount));
  }
  const quotes = [];
  for (const [date, amount] of dollars) {
    if (!amount) continue;
    const quote = rateOnOrBefore(rates, date);
    if (!quote) return { ...report, ...unavailable("No USD/INR reference rate within seven days on or before " + date + ".") };
    try {
      const value = conversion(Math.abs(Number(amount)), "USD", "INR", quote.rate).quotedMinor;
      flows.push({ date, amount: amount < 0n ? -value : value });
      quotes.push(quote);
    } catch {
      return { ...report, ...unavailable("Check USD amounts and exchange rates.") };
    }
  }
  return { ...report, ...annualReturns(flows), quotes: quotes.sort((a, b) => a.date.localeCompare(b.date)) };
}
