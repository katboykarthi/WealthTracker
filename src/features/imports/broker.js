import { readImportFile } from "../../services/importFile";
import { sanitizeInput } from "../../utils/security";
import { localDay } from "../wealth/calendar";
import { uniqueAssetIds } from "../wealth/identity";
import { appendTrades, tradeRow } from "../wealth/trades";
import { brokerKey, normalized, validReference } from "./brokerIdentity";
import { invalidNickname } from "./history";
import { statementTime, statementTimestamp } from "./statement";
import { exchanges, validStockSymbol } from "../wealth/stockQuotes";

export const brokerTemplate = "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees\r\n";
export const settlementHeaders = ["settlement date", "settlement dt", "settle date", "settled date", "settlementdate"];
const timestamps = ["trade timestamp", "execution timestamp", "fill timestamp", "order execution timestamp",
  "trade date & time", "trade date time", "trade date and time", "execution date time", "execution date and time",
  "fill date time", "fill date and time"];
export const executionClocks = ["time", "trade time", "execution time", "fill time", "traded time", "order execution time"];

// A full timestamp can supply the trade date or corroborate a separate date.
// Order placement time is not an execution clock.
export function executionColumns(names, dates) {
  const plain = dates.filter(name => !timestamps.includes(name));
  if (names.some(name => plain.includes(name))) return { date: plain, time: [...executionClocks, ...timestamps] };
  if (names.some(name => timestamps.includes(name))) return { date: timestamps, time: executionClocks };
  return { date: ["order execution time"], time: executionClocks.filter(name => name !== "order execution time") };
}

const headers = {
  reference: ["trade id", "execution id", "fill id", "exec id", "exchange trade id", "exchange trade no", "trade no", "trade number"],
  date: ["date", "trade date", "execution date", "fill date", "traded date", "exec date"],
  settlement: settlementHeaders,
  exchange: ["exchange", "exch", "exchange name"],
  name: ["stock", "symbol", "trading symbol", "name", "ticker", "tradingsymbol"],
  currency: ["currency", "ccy", "trade currency", "currency code"],
  kind: ["side", "buy/sell", "trade type", "b/s", "buy sell", "transaction type"],
  quantity: ["shares", "quantity", "qty", "trade qty", "traded quantity", "executed qty", "fill qty", "filled quantity"],
  price: ["price", "trade price", "price per share", "fill price", "execution price", "trade rate", "traded price"],
  fee: ["fee", "fees", "total fees", "total charges", "total taxes and charges"],
};

function columns(header) {
  const result = {};
  const names = header.map(value => normalized(value).replace(/_/g, " ").replace(/\.$/, ""));
  for (const [field, aliases] of Object.entries({ ...headers, ...executionColumns(names, headers.date) })) {
    const matches = names.flatMap((name, i) => aliases.includes(name) ? [i] : []);
    if (!matches.length && ["time", "exchange", "settlement"].includes(field)) continue;
    if (matches.length !== 1) {
      throw Object.assign(Error("Missing or ambiguous " + field + " column. Use the CSV template headings."),
        { code: "broker-header" });
    }
    result[field] = matches[0];
  }
  result.hasSymbol = ["symbol", "trading symbol", "ticker", "tradingsymbol"].includes(names[result.name]);
  result.segments = names.flatMap((name, i) => ["segment", "instrument type", "exchange segment", "asset class"].includes(name) ? [i] : []);
  return result;
}

const clean = value => String(value ?? "").trim();

function brokerTimestamp(value, date1904, format) {
  if (!format && typeof value !== "number" && !/^\d{4}-\d\d-\d\d(?:$|T| |,)/.test(clean(value))) return null;
  return statementTimestamp(value, date1904, format);
}

function parseLine(cells, col, line, date1904, today, width, format) {
  const raw = cells[col.reference];
  const reference = clean(raw);
  const name = clean(cells[col.name]);
  const currency = clean(cells[col.currency]).toUpperCase();
  const side = normalized(cells[col.kind]);
  const kind = side === "b" ? "buy" : side === "s" ? "sell" : side;
  const stamp = brokerTimestamp(cells[col.date], date1904, format);
  const date = stamp?.date ?? null;
  const rawTime = cells[col.time];
  const clock = statementTime(rawTime);
  const execution = !clock && clean(rawTime) ? brokerTimestamp(rawTime, date1904, format) : null;
  const separate = clock ?? execution?.time;
  const time = separate || stamp?.time;
  const row = { line, name, currency, reference, date, kind, ...(time && { time }) };
  function fail(error) { return { ...row, error }; }
  if (cells.length !== width) return fail("Column count differs from the header. Check commas and missing fields.");
  if (!validReference(reference) || (typeof raw !== "string" && (!Number.isSafeInteger(raw) || reference.length > 15))) {
    return fail("Use a unique trade ID. Store long IDs as text.");
  }
  if (!name || sanitizeInput(name) !== name) return fail("Check the stock name or symbol.");
  if (!["INR", "USD"].includes(currency)) return fail("Choose INR or USD.");
  if (col.segments.some(i => clean(cells[i]) && !/^(?:(?:nse|bse)[ -]?)?(?:equity|eq|cm|cash|stock|stocks|stk)$/i.test(clean(cells[i])))) {
    return fail("Only equity trades are supported. Check the segment.");
  }
  if (!date || date > today) return fail("Use a valid trade date through today.");
  // Keep settlement separate from fill identity and FIFO order.
  const settlement = cells[col.settlement];
  if (clean(settlement)) {
    const day = brokerTimestamp(settlement, date1904, format)?.date;
    if (!day || day < date) return fail("Use a valid settlement date on or after the trade date.");
    row.settlement = day;
  }
  if (execution && execution.date !== date) return fail("The execution timestamp must match the trade date.");
  if (clean(rawTime) && (!separate || (stamp.time &&
      (stamp.time.zoned !== separate.zoned || stamp.time.seconds !== separate.seconds)))) {
    return fail("Check the execution time and date columns.");
  }
  const symbol = name.toUpperCase();
  const exchange = clean(cells[col.exchange]).toUpperCase();
  if (col.hasSymbol && validStockSymbol(symbol)) {
    row.symbol = symbol;
    if (exchange && exchanges[currency].includes(exchange)) row.exchange = exchange;
  }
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

export function parseBrokerRows(rows, date1904 = false, today = localDay(), format) {
  const start = rows.findIndex(row => row.some(cell => clean(cell)));
  if (start < 0) return [];
  const col = columns(rows[start]);
  const entries = [];
  for (let i = start + 1; i < rows.length; i++) {
    if (!rows[i].some(cell => clean(cell))) continue;
    if (entries.length >= 2000) throw Error("Too many trades");
    entries.push(parseLine(rows[i], col, i + 1, date1904, today, rows[start].length, format));
  }
  return entries;
}

function add(map, key, item) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(item);
}

const fillKey = trade => JSON.stringify([trade.date, trade.kind, trade.quantity, trade.price, trade.feeMinor]);
const instrument = (name, currency) => JSON.stringify([normalized(name), currency]);

// Saved trades retain sequence but not clocks. Only a unique match in this
// report can tell us when an existing execution happened on its printed day.
function checkAppendOrder(entries, observed) {
  const days = new Map();
  return entries.map(row => {
    if (row.error || row.link || !row.stock?.trades?.length) return row;
    const { trades } = row.stock;
    const lastDate = trades.at(-1)?.date;
    if (row.date < lastDate) return { ...row, error: "Trade precedes saved history. Review earlier imports first." };
    if (row.date !== lastDate) return row;
    if (!days.has(row.stock)) {
      const latest = new Map();
      let incomplete = false;
      for (const trade of trades) {
        if (trade?.date !== lastDate) continue;
        const time = observed.get(trade);
        if (!time) incomplete = true;
        else latest.set(time.zoned, Math.max(latest.get(time.zoned) ?? -Infinity, time.seconds));
      }
      days.set(row.stock, { latest, incomplete });
    }
    const { latest, incomplete } = days.get(row.stock);
    if (row.time && latest.has(!row.time.zoned)) {
      return { ...row, error: "Use consistent time offsets for new and saved trades on this day." };
    }
    const last = row.time && latest.get(row.time.zoned);
    if (row.time && row.time.seconds < last) {
      return { ...row, error: "Execution falls before a saved trade. Review earlier imports before adding this fill." };
    }
    if (incomplete || !row.time || row.time.seconds === last) {
      return { ...row, note: "Check that this fill occurred after all saved activity on " + row.date + "." };
    }
    return row;
  });
}

// A broker reference identifies one execution within the named account.
// Match a manual fill only if both the saved and incoming match are unique.
export function reviewBroker(rows, assets, account) {
  const unique = uniqueAssetIds(assets);
  const byStock = new Map();
  const otherAccounts = new Set();
  const saved = new Map();
  const references = new Map();
  const incoming = new Map();
  const observed = new Map();
  for (const row of rows) if (row.reference) add(references, row.reference, row);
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
      const settled = prior[0].trade.broker.settlementDate;
      if (exact && settled && row.settlement && settled !== row.settlement) {
        return { ...row, error: "Trade ID conflicts with the saved settlement date." };
      }
      if (exact && references.get(row.reference).length === 1) observed.set(prior[0].trade, row.time);
      return { ...row, error: exact ? "Already imported." : "Trade ID conflicts with a saved execution." };
    }
    const group = stock || key;
    if (!incoming.has(group)) incoming.set(group, new Map());
    add(incoming.get(group), fillKey(row.trade), row);
    const other = !stock && otherAccounts.has(key);
    return { ...row, stock, group, duplicate: Boolean(stock || other),
      note: other ? "Another account holds this stock. Check the nickname before creating a separate holding." : "" };
  });
  const reviewed = entries.map(row => {
    if (references.get(row.reference)?.length > 1) return { ...row, error: "Repeated trade ID in file." };
    if (row.error || !row.stock) return row;
    const trades = row.stock.trades;
    if (trades === undefined) return { ...row, note: "Uses current shares as opening lot. Only select later trades." };
    if (!Array.isArray(trades)) return { ...row, error: "Check the saved trade history." };
    const manual = trades.filter(t => t && !t.broker && t.kind === row.kind && t.date === row.date);
    const exact = manual.filter(t => fillKey(t) === fillKey(row.trade));
    if (exact.length === 1 && incoming.get(row.group).get(fillKey(row.trade)).length === 1) {
      observed.set(exact[0], row.time);
      return { ...row, link: exact[0].id, note: "Match manual trade · link ID only" };
    }
    if (manual.some(t => t.quantity === row.trade.quantity || t.price === row.trade.price)) {
      return { ...row, error: "Possible manual trade mismatch. Check quantity, price and fees." };
    }
    return { ...row, note: "Add to " + row.stock.name };
  });
  return checkAppendOrder(reviewed, observed);
}

// Compare only like clocks within a holding and day. Unstamped files and
// simultaneous executions keep source order. Do not reorder saved history.
function orderExecutions(rows) {
  const clocks = new Map();
  for (const row of rows) {
    if (row.link) continue;
    const basis = row.time?.zoned ?? null;
    if (clocks.has(row.date) && clocks.get(row.date) !== basis) {
      throw Error(row.name + " · Use consistent execution times on " + row.date + " or import in file order without times.");
    }
    clocks.set(row.date, basis);
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) ||
    (a.time?.seconds ?? 0) - (b.time?.seconds ?? 0) || a.line - b.line);
}

function applyListing(updated, rows) {
  const symbols = new Set(rows.map(row => row.symbol).filter(Boolean));
  if (symbols.size !== 1) return updated;
  const [symbol] = symbols;
  const markets = new Set(rows.map(row => row.exchange).filter(Boolean));
  // The trade venue never replaces an existing user-confirmed quote mapping.
  if (updated.quoteListing || (updated.symbol && normalized(updated.symbol) !== normalized(symbol))) return updated;
  const [exchange] = markets;
  if (updated.exchange && (markets.size !== 1 || normalized(updated.exchange) !== normalized(exchange))) return updated;
  if (markets.size !== 1 || (exchange === "BSE" && /^\d+$/.test(symbol))) return { ...updated, symbol };
  return { ...updated, symbol, exchange };
}

export function brokerBatch(selected, account, batchId, {
  importedAt = new Date().toISOString(), today = localDay(), settlementAccounts = {},
} = {}) {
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
    orderExecutions(rows);
    const { stock, name } = rows[0];
    const links = new Map();
    const fills = [];
    for (const row of rows) {
      const broker = { batchId, importedAt, account, reference: row.reference };
      if (!row.link && settlementAccounts[row.currency]) {
        if (!row.settlement || row.settlement < row.trade.date || row.settlement > today) {
          throw Error("Row " + row.line + " needs a settlement date from the trade date through today.");
        }
        // Same-day posts retain the original record shape for older readers.
        if (row.settlement !== row.trade.date) broker.settlementDate = row.settlement;
      }
      if (row.link) links.set(row.link, broker);
      else fills.push({ ...row.trade, id: "fill-" + batchId + "-" + row.line, broker });
    }
    try {
      const position = appendTrades(stock, fills, name, today, links);
      const updated = fills.length ? applyListing(position, rows) : position;
      if (stock) changes.set(stock, updated);
      else additions.push(updated);
    } catch (error) { throw Error(name + " · " + error.message); }
  }
  return { changes, additions };
}
