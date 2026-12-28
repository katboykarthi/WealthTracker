import { equal } from "../../services/database/equal";
import { isAction, stockHistory } from "../wealth/trades";
import { readBook, tradeAmount } from "./book";

function check(condition) {
  if (!condition) throw Object.assign(Error("Check stock trades and their cash postings."), { code: "book-invalid" });
}

// Trade IDs are also posting IDs. A broker reference added to a manual
// execution changes neither its identity nor the amount posted.
function posting(stock, trade, account) {
  const { id, currency } = trade;
  // The broker supplies net cash in lieu. No additional fee is deducted.
  const { kind, grossMinor, feeMinor } = isAction(trade.kind)
    ? { kind: "sell", grossMinor: trade.cashMinor, feeMinor: 0 } : trade;
  const date = trade.broker?.settlementDate ?? trade.date;
  return { kind: "trade", id, account, assetId: stock.id, name: stock.name, date, currency, side: kind,
    grossMinor, feeMinor, value: tradeAmount(kind, grossMinor, feeMinor) };
}

export function checkTradeLinks(assets, state) {
  if (!state.tradeLinks.size) return;
  const stocks = new Map();
  for (const asset of assets) stocks.set(asset.id, stocks.has(asset.id) ? null : asset);
  const checked = new Map();
  for (const event of state.tradeLinks.values()) {
    const stock = stocks.get(event.assetId);
    check(stock && Array.isArray(stock.trades));
    if (!checked.has(stock)) {
      stockHistory(stock);
      checked.set(stock, new Map(stock.trades.map(trade => [trade.id, trade])));
    }
    const trade = checked.get(stock).get(event.id);
    check(trade && equal(event, posting(stock, trade, event.account)));
  }
}

// Only new executions post. Opening lots, manual matches, earlier trades
// and trades with no chosen cash account leave cash unchanged.
export function withTradeCash(batch, book, choices) {
  if (!Object.values(choices).some(Boolean) && !batch.reverseTrades) return batch;
  const events = [];
  if (batch.reverseTrades) {
    const { tradeLinks } = readBook(book);
    for (const [before, after] of batch.changes) {
      const keep = new Set(after?.trades?.map(row => row.id));
      for (const trade of before.trades) {
        const prior = tradeLinks.get(trade.id);
        if (prior && prior.assetId === before.id && !keep.has(trade.id)) {
          events.push({ kind: "undo", id: "undo-" + batch.reverseTrades + "-" + events.length,
            original: prior.id, date: prior.date });
        }
      }
    }
  }
  function collect(stock, before) {
    if (!stock) return;
    const account = choices[stock.currency];
    if (!account) return;
    const existing = new Set(before?.trades?.map(trade => trade.id));
    for (const trade of stock.trades) {
      if ((["buy", "sell"].includes(trade.kind) || trade.cashMinor) && !existing.has(trade.id)) {
        events.push(posting(stock, trade, account));
      }
    }
  }
  for (const [before, stock] of batch.changes) collect(stock, before);
  for (const stock of batch.additions) collect(stock);
  if (!events.length) return batch;
  events.sort((a, b) => a.date.localeCompare(b.date));
  const accountBook = { version: 1, events: [...book.events, ...events] };
  readBook(accountBook);
  return { ...batch, reviewedBook: book, accountBook };
}

export function checkTradeAppend(before, after, assets, nextAssets) {
  check(Array.isArray(before?.events) && Array.isArray(after?.events) &&
    after.events.length > before.events.length && equal(before.events, after.events.slice(0, before.events.length)));
  const previous = new Set();
  for (const stock of assets) {
    if (Array.isArray(stock.trades)) for (const trade of stock.trades) previous.add(trade.id);
  }
  const linked = readBook(before).tradeLinks;
  const remaining = new Set(nextAssets.flatMap(stock => Array.isArray(stock.trades) ? stock.trades.map(row => row.id) : []));
  for (const event of after.events.slice(before.events.length)) {
    if (event.kind === "undo") {
      check(linked.has(event.original) && previous.has(event.original) && !remaining.has(event.original));
    } else check(event.kind === "trade" && !previous.has(event.id));
  }
  checkTradeLinks(nextAssets, readBook(after));
}
