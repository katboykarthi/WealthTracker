import { calendarDay, localDay } from "./calendar";
import { priceInfo } from "./prices";
import { stockHistory } from "./trades";
import { tradeAmount } from "../accounts/book";
import { conversion } from "../accounts/fx";
import { rateOnOrBefore } from "./referenceRates";
import { dividendFlows } from "../money/dividends";

const year = 365 * 86400000;
const unavailable = reason => ({ reason, xirr: null, cagr: null });

// A small dividend between purchases introduces extra sign changes. If every
// proper prefix is nonpositive, future value decreases for nonnegative rates.
// If every proper suffix is nonnegative, present value decreases for negative
// rates. Together these guarantee a single root across the two ranges.
function boundedPayments(rows) {
  let prefix = 0n, suffix = 0n;
  for (let i = 0; i < rows.length - 1; i++) {
    prefix += BigInt(rows[i][1]);
    suffix += BigInt(rows[rows.length - 1 - i][1]);
    if (prefix > 0n || suffix < 0n) return false;
  }
  return true;
}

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
  if (rows.slice(firstReceipt).some(([, amount]) => amount < 0) && !boundedPayments(rows)) {
    return unavailable("Payments change direction more than once. XIRR may be ambiguous.");
  }
  const start = rows[0][0];
  const end = rows.at(-1)[0];
  const origin = calendarDay(start);
  const duration = (calendarDay(end) - origin) / year;
  const terms = rows.map(([day, amount]) => ({ amount, years: (calendarDay(day) - origin) / year }));
  // Bisect log(1 + rate) to keep all candidate rates above -100%.
  // Scale by a positive factor to keep all exponents nonpositive.
  const npv = log => terms.reduce((sum, term) =>
    sum + term.amount * Math.exp(log * ((log < 0 ? duration : 0) - term.years)), 0);
  let low = -25, high = 25;
  if (npv(low) < 0 || npv(high) > 0) return unavailable("Annualized return is outside the display range.");
  for (let i = 0; i < 90; i++) {
    const middle = (low + high) / 2;
    if (npv(middle) > 0) low = middle;
    else high = middle;
  }
  const xirr = Math.expm1((low + high) / 2);
  const cagr = rows.length === 2 ? Math.expm1(Math.log(rows[1][1] / -rows[0][1]) / duration) : null;
  return { start, end, xirr, cagr, short: duration < 1 };
}

function position(asset, day, dividends) {
  const stock = asset.record;
  if (!stock.trades?.length || stock.trades[0].kind === "opening") {
    return unavailable("Missing dated purchases for the opening shares.");
  }
  const state = stockHistory(stock, day);
  const flows = state.activity.filter(row => row.cashMinor || ["buy", "sell"].includes(row.kind)).map(row => ({
    date: row.date, amount: row.cashMinor ?? tradeAmount(row.kind, row.grossMinor, row.feeMinor),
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
  const payments = flows.concat(dividends);
  return { ...annualReturns(payments), priceDay, flows: payments, dividends: dividends.length };
}

export function stockPerformance(assets, currency, day = localDay(), incomes = [], includeDividends = true) {
  const { byStock, total } = dividendFlows(assets, currency, incomes, day);
  const rows = assets.filter(row => row.typeId === "stocks" && row.currency === currency).map(asset => {
    try { return { name: asset.name, ...position(asset, day, includeDividends && byStock.get(asset) || []) }; }
    catch { return { name: asset.name, ...unavailable("Check this holding’s trade history.") }; }
  });
  const included = rows.filter(row => row.flows);
  const result = annualReturns(included.flatMap(row => row.flows));
  const dividends = included.reduce((sum, row) => sum + row.dividends, 0);
  return { ...result, rows, included: included.length, day, currency, dividends, totalDividends: total };
}

export function combinedStockPerformance(assets, rates, day = localDay(), incomes = [], includeDividends = true) {
  const inr = stockPerformance(assets, "INR", day, incomes, includeDividends);
  const usd = stockPerformance(assets, "USD", day, incomes, includeDividends);
  const rows = [...inr.rows, ...usd.rows];
  const report = { included: inr.included + usd.included, rows, day,
    dividends: inr.dividends + usd.dividends, totalDividends: inr.totalDividends + usd.totalDividends };
  const flows = inr.rows.flatMap(row => row.flows || []);
  const dollars = new Map();
  for (const { date, amount } of usd.rows.flatMap(row => row.flows || [])) {
    dollars.set(date, (dollars.get(date) || 0n) + BigInt(amount));
  }
  const quotes = [];
  for (const [date, amount] of dollars) {
    if (!amount) continue;
    const quote = rateOnOrBefore(rates, date);
    if (!quote) return { ...report, missingRate: true,
      ...unavailable("No USD/INR reference rate within seven days on or before " + date + ".") };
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
