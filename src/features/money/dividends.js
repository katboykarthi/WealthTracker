import { parsePaise } from "../../utils/amounts";
import { calendarDay, localDay } from "../wealth/calendar";
import { uniqueAssetIds } from "../wealth/identity";
import { cashUnit, payoutType } from "./cashFlow";

// Keep original ID types. A dividend may arrive after the last shares were sold.
export function dividendStocks(assets, currency) {
  if (!["INR", "USD"].includes(currency)) return new Map();
  const unique = uniqueAssetIds(assets);
  const stocks = assets.filter(asset => asset.typeId === "stocks" && unique.has(asset.id) &&
    (asset.currency || "INR") === currency && asset.trades?.[0]?.kind === "buy" &&
    calendarDay(asset.trades[0].date));
  return new Map(stocks.map(asset => [asset.id, asset]));
}

export function matchesDividend(row, stock, day = localDay()) {
  return stock && payoutType(row) === "dividend" && cashUnit(row) === (stock.currency || "INR") &&
    calendarDay(row.date) && (!row.month || row.date.startsWith(row.month + "-")) &&
    row.date >= stock.trades[0].date && row.date <= day;
}

function collectDividends(assets, currency, incomes, day, project) {
  const stocks = dividendStocks(assets, currency);
  const ids = uniqueAssetIds(incomes);
  const byStock = new Map();
  let total = 0;
  for (const row of incomes) {
    if (payoutType(row) !== "dividend" || cashUnit(row) !== currency) continue;
    total++;
    const stock = stocks.get(row.linkedAssetId);
    if (!ids.has(row.id) || !matchesDividend(row, stock, day)) continue;
    const amount = typeof row.amount === "string" || typeof row.amount === "number" ? parsePaise(row.amount) : null;
    if (!amount) continue;
    if (!byStock.has(stock)) byStock.set(stock, []);
    byStock.get(stock).push(project(row, amount));
  }
  return { byStock, total };
}

export function dividendFlows(assets, currency, incomes, day) {
  return collectDividends(assets, currency, incomes, day, (row, amount) => ({ date: row.date, amount, dividend: true }));
}

export function linkedDividends(assets, currency, incomes, day) {
  const { byStock } = collectDividends(assets, currency, incomes, day, (entry, amount) => ({ entry, amount }));
  const result = new Map();
  for (const [stock, rows] of byStock) {
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    result.set(stock, { rows, total: Number.isSafeInteger(total) ? total : null });
  }
  return result;
}
