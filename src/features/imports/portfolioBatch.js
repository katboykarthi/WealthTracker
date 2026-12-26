import { parsePaise } from "../../utils/amounts";
import { display } from "../accounts/book";
import { buildCashRecord } from "../money/records";
import { uniqueAssetIds } from "../wealth/identity";
import { localDay } from "../wealth/calendar";
import { appendTrades, tradeRow } from "../wealth/trades";

const tradeKey = row => JSON.stringify([row.date, row.kind, row.quantity, row.price, row.feeMinor]);
const payoutKey = row => JSON.stringify([row.linkedAssetId, row.date, row.currency ?? "INR", parsePaise(row.amount)]);

function requireRow(condition, message) {
  if (!condition) throw Error(message);
}

export function reviewPortfolioRows(mode, text, holdings, incomes, currency, makeId = () => crypto.randomUUID()) {
  const lines = text.trim().split(/\r?\n/);
  requireRow(lines.length <= 100 && text.length <= 25000, "Review up to 100 rows and 25,000 characters at a time.");
  const unique = uniqueAssetIds(holdings);
  const stocks = holdings.filter(row => row.typeId === "stocks" && row.currency === currency);
  const seen = new Set(incomes.filter(row => row.incomeType === "dividend").map(payoutKey));
  const changes = new Map();
  return lines.map((line, index) => {
    const row = { id: makeId(), index: index + 1, currency, selected: false, instrumentLabel: "Row " + (index + 1) };
    try {
      const parts = line.split(",").map(part => part.trim());
      const dividend = mode === "dividends";
      requireRow(parts.length === (dividend ? 4 : 6), "Check the number of comma-separated fields.");
      const date = parts[0];
      const name = parts[dividend ? 1 : 2];
      const candidates = stocks.filter(stock => stock.name === name);
      Object.assign(row, { instrumentLabel: name, date });
      const stock = candidates[0];
      requireRow(name && candidates.length === 1 && unique.has(stock.id) && stock.record,
        "Use the exact name of one uniquely identified stock in this currency.");
      if (dividend) {
        requireRow(parts[3] === currency, "Check the payment currency.");
        const { entry, error } = buildCashRecord({ name, paidOn: date, amount: parts[2], currency, notes: "",
          incomeType: "dividend", linkedAssetId: stock.id, holdings });
        requireRow(entry, error);
        const key = payoutKey(entry);
        Object.assign(row, { amountLabel: display(parsePaise(parts[2]), currency), kind: "Dividend" });
        if (seen.has(key)) return { ...row, state: "duplicate", reason: "Same stock, day and amount." };
        seen.add(key);
        row.entry = { ...entry, id: row.id };
      } else {
        const kind = parts[1].toLowerCase();
        requireRow(["buy", "sell"].includes(kind) && parts[5] !== "", "Enter buy or sell and an explicit fee, including zero.");
        const trade = tradeRow({ kind, currency, date, id: row.id, quantity: parts[3], price: parts[4], fee: parts[5] });
        requireRow(Number.isSafeInteger(trade.feeMinor), "Check the fee.");
        Object.assign(row, { kind, quantityLabel: trade.quantity, priceLabel: trade.price,
          amountLabel: display(trade.grossMinor, currency), reason: "Fee " + display(trade.feeMinor, currency) });
        const current = changes.get(stock.record) ?? stock.record;
        if (current.trades?.some(item => tradeKey(item) === tradeKey(trade))) {
          return { ...row, state: "duplicate", reason: "Matching trade already recorded or pasted." };
        }
        changes.set(stock.record, appendTrades(current, [trade], name, localDay()));
        row.stock = stock.record;
        row.trade = trade;
      }
      return { ...row, state: "ready" };
    } catch (error) {
      return { ...row, state: "malformed", reason: error.message };
    }
  });
}

export function portfolioBatchPatch(state, batch) {
  const { assets, incomes } = state;
  const { rows, holdings, reviewedIncomes, mode } = batch;
  if (assets.length !== holdings.length || holdings.some((item, index) => item.record !== assets[index]) ||
      incomes !== reviewedIncomes) {
    throw Object.assign(Error("Review current holdings and income."), { code: "batch-stale" });
  }
  const selected = rows.filter(row => row.selected);
  requireRow(selected.length && selected.every(row => row.state === "ready"), "Select valid rows.");
  if (mode === "dividends") {
    const ids = new Set(incomes.map(row => row.id));
    for (const row of selected) {
      requireRow(row.entry && !ids.has(row.entry.id), "Review the payment identity.");
      ids.add(row.entry.id);
    }
    // Include the unchanged holdings for the transaction's concurrency check.
    return { assets, incomes: [...incomes, ...selected.map(row => row.entry)] };
  }
  const byStock = new Map();
  for (const row of selected) {
    requireRow(row.trade && assets.includes(row.stock), "Review the selected trade.");
    if (!byStock.has(row.stock)) byStock.set(row.stock, []);
    byStock.get(row.stock).push(row.trade);
  }
  try {
    return { assets: assets.map(stock => byStock.has(stock)
      ? appendTrades(stock, byStock.get(stock), stock.name, localDay()) : stock) };
  } catch (error) {
    throw Object.assign(Error("Review selected trades in order. " + error.message), { code: "batch-invalid" });
  }
}
