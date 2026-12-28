import { normalized } from "./brokerIdentity";
import { statementDay } from "./statement";
import { uniqueAssetIds } from "../wealth/identity";
import { listingFor } from "../wealth/stockQuotes";
import { localDay } from "../wealth/calendar";
import { appendActions, stockHistory } from "../wealth/trades";
import { decimal } from "../wealth/amounts";
import { withTradeCash } from "../accounts/tradeCash";
import { equal } from "../../services/database/equal";

export const actionTemplate = "Stock,Currency,Effective Date,Action,Count,Per,Market Price,Net Cash\r\n";
const headers = {
  name: ["stock", "name", "symbol", "trading symbol", "ticker", "listing"],
  currency: ["currency", "ccy"],
  date: ["effective date", "ex date", "date"],
  kind: ["action", "action type", "corporate action"],
  count: ["count", "new shares", "additional shares"],
  per: ["per", "for every", "existing shares"],
  market: ["market price", "current price", "cmp"],
  cash: ["net cash", "net cash in lieu"],
};
const text = value => String(value ?? "").trim();

export function parseActions({ rows, date1904 }) {
  const start = rows.findIndex(row => row.some(text));
  if (start === -1) return [];
  const header = rows[start].map(value => normalized(value).replace(/_/g, " "));
  const columns = {};
  for (const [key, aliases] of Object.entries(headers)) {
    const indexes = header.flatMap((name, i) => aliases.includes(name) ? [i] : []);
    if (!indexes.length && key === "cash") continue;
    if (indexes.length !== 1) throw Error("Missing or ambiguous " + aliases[0] + " column. Use the actions template.");
    columns[key] = indexes[0];
  }
  if (header.length !== Object.keys(columns).length) throw Error("Use only the columns in the actions template.");
  const entries = [];
  for (let i = start + 1; i < rows.length; i++) {
    const cells = rows[i];
    if (!cells.some(text)) continue;
    if (entries.length >= 2000) throw Error("Choose up to 2,000 actions.");
    if (cells.length !== header.length) throw Error("Check the number of fields on line " + (i + 1) + ".");
    const get = key => text(cells[columns[key]]);
    const raw = cells[columns.date];
    const date = (typeof raw === "number" && Number.isInteger(raw)) || /^\d{4}-\d\d-\d\d$/.test(text(raw))
      ? statementDay(raw, date1904) : null;
    const type = normalized(get("kind"));
    const kind = ["split", "stock split", "reverse split"].includes(type) ? "split"
      : ["bonus", "bonus shares"].includes(type) ? "bonus" : null;
    const name = get("name");
    const currency = get("currency").toUpperCase();
    const count = get("count"), per = get("per");
    if (!name || !["USD", "INR"].includes(currency) || !date || !kind ||
        (type === "reverse split" && Number(count) >= Number(per)) ||
        (kind === "bonus" && header[columns.count] === "new shares") ||
        (kind === "split" && header[columns.count] === "additional shares")) {
      throw Error("Check stock, currency, date and action on line " + (i + 1) + ".");
    }
    entries.push({ line: i + 1, name, currency, date, kind, count, per, market: get("market"), cash: get("cash") });
  }
  return entries;
}

// Review a holding as one unit. A later ratio depends on every earlier action.
export function reviewActions(rows, assets, today = localDay()) {
  const unique = uniqueAssetIds(assets);
  const index = new Map();
  const key = (name, currency) => JSON.stringify([normalized(name), currency]);
  for (const stock of assets) {
    if (stock.typeId !== "stocks") continue;
    for (const alias of new Set([normalized(stock.name), normalized(stock.symbol), normalized(listingFor(stock))])) {
      if (!alias) continue;
      const id = key(alias, stock.currency || "INR");
      index.set(id, index.has(id) ? null : stock);
    }
  }
  const entries = [], groups = new Map();
  for (const row of rows) {
    const stock = index.get(key(row.name, row.currency));
    if (!stock || !unique.has(stock.id)) {
      entries.push({ ...row, error: stock === undefined ? "No matching stock in this currency." : "Ambiguous stock. Use a unique listing." });
      continue;
    }
    if (!groups.has(stock)) {
      const entry = { line: row.line, name: stock.name, currency: row.currency, stock, actions: [] };
      groups.set(stock, entry);
      entries.push(entry);
    }
    groups.get(stock).actions.push(row);
  }
  for (const entry of groups.values()) {
    try {
      entry.actions.sort((a, b) => a.date.localeCompare(b.date) || a.line - b.line);
      const market = decimal(entry.actions[0].market);
      if (!market?.gt(0) || entry.actions.some(row => !decimal(row.market)?.eq(market))) {
        throw Error("Use the same current market price for all actions on this holding.");
      }
      const next = applyGroup(entry, "preview", today);
      entry.next = next;
      entry.preview = stockHistory(next, today).activity.slice(-entry.actions.length);
    } catch (error) { entry.error = error.message; }
  }
  return entries;
}

function applyGroup(entry, id, today) {
  return appendActions(entry.stock, entry.actions.map(row => ({ ...row, id: "action-" + id + "-" + row.line })), today);
}

export function actionBatch(selected, id, book, choices = {}, today = localDay()) {
  const changes = new Map();
  for (const entry of selected) {
    if (entry.error || !entry.next || changes.has(entry.stock)) throw Error("Check the selected holdings.");
    changes.set(entry.stock, applyGroup(entry, id, today));
  }
  return withTradeCash({ changes, additions: [] }, book, choices);
}

// Keep recovery in this review session. Never overwrite a later edit or
// discard a subsequent trade. Cash reversals append to the current book.
export function undoActionBatch(batch, assets, book, id) {
  const unique = uniqueAssetIds(assets);
  const current = new Map(assets.map(stock => [stock.id, stock]));
  const changes = new Map();
  for (const [before, after] of batch.changes) {
    const stock = current.get(after.id);
    if (!unique.has(after.id) || !equal(stock, after)) throw Error("A holding changed since the import. Undo is unavailable.");
    changes.set(stock, before);
  }
  return withTradeCash({ reverseTrades: id, changes, additions: [] }, book, {});
}
