import { readImportFile } from "../../services/importFile";
import { sanitizeInput } from "../../utils/security";
import { localDay } from "../wealth/calendar";
import { uniqueAssetIds } from "../wealth/identity";
import { appendTrades, tradeRow } from "../wealth/trades";
import { brokerKey, normalized, validReference } from "./brokerIdentity";
import { invalidNickname } from "./history";
import { statementDay } from "./statement";

export const brokerTemplate = "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees\r\n";

const headers = {
  reference: ["trade id", "execution id", "fill id"],
  date: ["date", "trade date"],
  name: ["stock", "symbol", "name"],
  currency: ["currency", "ccy"],
  kind: ["side", "buy/sell", "trade type"],
  quantity: ["shares", "quantity", "qty"],
  price: ["price", "trade price", "price per share"],
  fee: ["fee", "fees", "total fees"],
};

function columns(header) {
  const result = {};
  for (const [field, aliases] of Object.entries(headers)) {
    const matches = header.flatMap((value, i) => aliases.includes(normalized(value).replace(/_/g, " ")) ? [i] : []);
    if (matches.length !== 1) {
      throw Object.assign(Error("Missing or ambiguous " + field + " column. Use the CSV template headings."),
        { code: "broker-header" });
    }
    result[field] = matches[0];
  }
  return result;
}

const clean = value => String(value ?? "").trim();

function parseLine(cells, col, line, date1904, today, width) {
  const raw = cells[col.reference];
  const reference = clean(raw);
  const name = clean(cells[col.name]);
  const currency = clean(cells[col.currency]).toUpperCase();
  const kind = normalized(cells[col.kind]);
  const rawDate = cells[col.date];
  const date = typeof rawDate === "number" || /^\d{4}-\d\d-\d\d$/.test(clean(rawDate))
    ? statementDay(rawDate, date1904) : null;
  const row = { line, name, currency, reference, date, kind };
  function fail(error) { return { ...row, error }; }
  if (cells.length !== width) return fail("Column count differs from the header. Check commas and missing fields.");
  if (!validReference(reference) || (typeof raw !== "string" && (!Number.isSafeInteger(raw) || reference.length > 15))) {
    return fail("Use a unique trade ID. Store long IDs as text.");
  }
  if (!name || sanitizeInput(name) !== name) return fail("Check the stock name or symbol.");
  if (!["INR", "USD"].includes(currency)) return fail("Choose INR or USD.");
  if (!date || date > today) return fail("Use a valid trade date through today.");
  if (!["buy", "sell"].includes(kind)) return fail("Use Buy or Sell.");
  try {
    const trade = tradeRow({ kind, currency, date, quantity: cells[col.quantity], price: cells[col.price],
      fee: clean(cells[col.fee]) });
    if (!clean(cells[col.fee]) || trade.feeMinor === null) return fail("Enter fees to two places, or 0.");
    if (!trade.grossMinor) return fail("Check the trade amount.");
    return { ...row, trade };
  } catch (error) { return fail(error.message); }
}

export async function parseBrokerFile(file, today = localDay()) {
  const { rows, date1904 } = await readImportFile(file);
  return parseBrokerRows(rows, date1904, today);
}

export function parseBrokerRows(rows, date1904 = false, today = localDay()) {
  const start = rows.findIndex(row => row.some(cell => clean(cell)));
  if (start < 0) return [];
  const col = columns(rows[start]);
  const entries = [];
  for (let i = start + 1; i < rows.length; i++) {
    if (!rows[i].some(cell => clean(cell))) continue;
    if (entries.length >= 2000) throw Error("Too many trades");
    entries.push(parseLine(rows[i], col, i + 1, date1904, today, rows[start].length));
  }
  return entries;
}

function add(map, key, item) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(item);
}

const fillKey = trade => JSON.stringify([trade.date, trade.kind, trade.quantity, trade.price, trade.feeMinor]);
const instrument = (name, currency) => JSON.stringify([normalized(name), currency]);

// A broker reference identifies one execution within the named account.
// Match a manual fill only if both the saved and incoming match are unique.
export function reviewBroker(rows, assets, account) {
  const unique = uniqueAssetIds(assets);
  const byStock = new Map();
  const otherAccounts = new Set();
  const saved = new Map();
  const references = new Map();
  const incoming = new Map();
  for (const stock of assets) {
    if (stock.typeId !== "stocks") continue;
    const trades = Array.isArray(stock.trades) ? stock.trades : [];
    const owner = trades.find(t => t?.broker)?.broker.account || stock.holdingImport?.account;
    for (const alias of new Set([normalized(stock.name), normalized(stock.symbol)])) {
      if (!alias) continue;
      const key = instrument(alias, stock.currency || "INR");
      if (owner && normalized(owner) !== normalized(account)) otherAccounts.add(key);
      else add(byStock, key, stock);
    }
    for (const trade of trades) {
      if (trade?.broker) add(saved, brokerKey(trade.broker.account, trade.broker.reference), { stock, trade });
    }
  }
  const entries = rows.map(row => {
    if (row.reference) add(references, row.reference, row);
    if (row.error) return row;
    const key = instrument(row.name, row.currency);
    const matches = byStock.get(key) || [];
    const stock = matches[0];
    if (matches.length > 1 || (stock && !unique.has(stock.id))) {
      return { ...row, error: "Ambiguous holding. Check the account and stock identity." };
    }
    if (row.report === "trade_book" && stock?.holdingImport) {
      return { ...row, error: "Overlaps a holdings snapshot. Check the position before adding later trades manually." };
    }
    const prior = saved.get(brokerKey(account, row.reference));
    if (prior) {
      const exact = prior.length === 1 && stock === prior[0].stock && fillKey(row.trade) === fillKey(prior[0].trade);
      return { ...row, error: exact ? "Already imported." : "Trade ID conflicts with a saved execution." };
    }
    const group = stock || key;
    if (!incoming.has(group)) incoming.set(group, new Map());
    add(incoming.get(group), fillKey(row.trade), row);
    const other = !stock && otherAccounts.has(key);
    return { ...row, stock, group, duplicate: Boolean(stock || other),
      note: other ? "Another account holds this stock. Check the nickname before creating a separate holding." : "" };
  });
  return entries.map(row => {
    if (references.get(row.reference)?.length > 1) return { ...row, error: "Repeated trade ID in file." };
    if (row.error || !row.stock) return row;
    const trades = row.stock.trades;
    if (trades === undefined) return { ...row, note: "Uses current shares as opening lot. Only select later trades." };
    if (!Array.isArray(trades)) return { ...row, error: "Check the saved trade history." };
    const manual = trades.filter(t => t && !t.broker && t.kind === row.kind && t.date === row.date);
    const exact = manual.filter(t => fillKey(t) === fillKey(row.trade));
    if (exact.length === 1 && incoming.get(row.group).get(fillKey(row.trade)).length === 1) {
      return { ...row, link: exact[0].id, note: "Match manual trade · link ID only" };
    }
    if (manual.some(t => t.quantity === row.trade.quantity || t.price === row.trade.price)) {
      return { ...row, error: "Possible manual trade mismatch. Check quantity, price and fees." };
    }
    return { ...row, note: "Add to " + row.stock.name };
  });
}

export function brokerBatch(selected, account, batchId, importedAt = new Date().toISOString(), today = localDay()) {
  if (invalidNickname(account) || !selected.length) throw Error("Check the account and selection.");
  const groups = new Map();
  const seen = new Set();
  for (const row of selected) {
    if (row.error || !row.trade || !row.group || seen.has(row.reference)) throw Error("Check the selected trades.");
    seen.add(row.reference);
    add(groups, row.group, row);
  }
  const changes = new Map();
  const additions = [];
  for (const rows of groups.values()) {
    rows.sort((a, b) => a.date.localeCompare(b.date) || a.line - b.line);
    const { stock, name } = rows[0];
    const links = new Map();
    const fills = [];
    for (const row of rows) {
      const broker = { batchId, importedAt, account, reference: row.reference };
      if (row.link) links.set(row.link, broker);
      else fills.push({ ...row.trade, id: "fill-" + batchId + "-" + row.line, broker });
    }
    try {
      const updated = appendTrades(stock, fills, name, today, links);
      if (stock) changes.set(stock, updated);
      else additions.push(updated);
    } catch (error) { throw Error(name + " · " + error.message); }
  }
  return { changes, additions };
}
