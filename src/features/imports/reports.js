import { parseHoldingRows } from "../../services/angelOneImportService";
import { parseStatementRows } from "../../services/hdfcImportService";
import { feeComponents, sumCharges } from "./tradeCharges";
import { executionClocks, executionColumns, parseBrokerRows, settlementHeaders } from "./broker";
import { statementDay } from "./statement";

const text = value => String(value ?? "").trim();
export const words = value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const heading = value => words(value).replace(/ (?:in )?(?:inr|rs|rupees)$/, "");
const field = (id, label, names, required = false) => ({ id, label, required, aliases: names.split("|") });
const dateBases = "date|trade date|traded date|transaction date|txn date|txn dt|transaction dt|posting date|voucher date|vch date|trans date|execution date".split("|");
const date = field("date", "Date", [
  ...dateBases,
  "datetime",
  ...dateBases.flatMap(name => [name + " time", name + " and time"]),
].join("|"), true);
const tradeDate = { ...date, aliases: [...date.aliases, "fill date", "fill date time"] };
const currency = field("currency", "Currency", "currency|ccy|transaction currency|currency code|account currency|txn currency");
const quantity = field("quantity", "Quantity", "quantity|shares|qty|trade qty|trade quantity|traded qty|traded quantity|executed qty|executed quantity|units|holding qty");
const symbol = field("symbol", "Trading symbol", "symbol|trading symbol|tradingsymbol|scrip|scrip code|scrip name symbol|scrip symbol|stock|ticker");
const name = field("name", "Security name", "scrip name|name|company name|security name|stock name");
const direction = field("direction", "Direction", "dr cr|cr dr|debit credit|credit debit|debit credit indicator|dr cr indicator|transaction type|direction");
const cash = [
  date, field("name", "Description", "description|narration|remarks|particular|particulars|transaction particulars|transaction details|details", true),
  field("debit", "Debit", "debit|withdrawal|withdrawal amt|withdrawal amount|withdrawal dr|withdrawals|debit amount|debit amt|dr|dr amount|dr amt"),
  field("credit", "Credit", "credit|deposit|deposit amt|deposit amount|deposit cr|deposits|credit amount|credit amt|cr|cr amount|cr amt"),
  field("amount", "Amount", "amount|amt|transaction amount|txn amount|net amount"),
  direction,
  field("balance", "Running balance", "balance|bal|running balance|running bal|closing balance|closing bal|ledger balance|account balance"),
  field("reference", "Reference", "ref no|transaction id|txn id|reference|reference no|reference number|utr|voucher no|vch no|voucher number|chq ref no|chq ref number|cheque reference no|utr no|txn ref no"), currency,
];
export const reports = {
  trade_book: [
    field("reference", "Execution ID", "trade id|trade number|trade no|trade num|exchange trade number|exchange trade id|exchange trade no|exchange trade num|execution id|exec id|fill id", true),
    tradeDate, field("time", "Execution time", executionClocks.join("|")),
    field("settlement", "Settlement date", settlementHeaders.join("|")),
    { ...symbol, required: true }, field("exchange", "Exchange", "exchange|exch|exchange name"), currency,
    field("side", "Side", "side|buy sell|b s|buy sell indicator|buy sell type|trade type|buy or sell|transaction type", true),
    { ...quantity, required: true, aliases: [...quantity.aliases, "fill qty", "fill quantity", "filled qty", "filled quantity"] },
    field("price", "Price per share", "fill price|trade price|trade rate|traded price|traded rate|price|rate|execution price|executed price|price per share", true),
    field("fee", "Total fees", "fees|fee|total fees|charges|total charges|total taxes and charges"),
  ],
  holdings_snapshot: [name, field("value", "Current value", "current value|market value|value|present value", true),
    symbol, { ...quantity, aliases: [...quantity.aliases, "holdings", "holding quantity", "total qty"] },
    field("average", "Average cost", "avg price|average price|avg cost|average cost|avg purchase price|buy avg|cost price"),
    field("price", "Market price", "ltp|market price|cmp|current price|last traded price|nav"),
    field("isin", "ISIN", "isin|isin code"), field("exchange", "Exchange", "exchange|exch|market"),
    field("type", "Asset type", "type|asset type|segment|product"), currency,
    field("asOf", "Report date", "as of|as on|as on date|as of date|price date|valuation date|nav date|report date")],
  bank_statement: cash,
  broker_ledger: cash,
};

export function layout(row, report) {
  const headers = row.map((cell, i) => (i + 1) + " · " + (text(cell).slice(0, 80) || "Untitled"));
  const mapping = {};
  const suggestions = {};
  const names = row.map(heading);
  const execution = report === "trade_book" ? executionColumns(names, tradeDate.aliases) : {};
  for (const { id, aliases } of reports[report]) {
    const matches = headers.filter((_, i) => (execution[id] ?? aliases).includes(names[i]));
    if (matches.length === 1) mapping[id] = matches[0];
    if (matches.length > 1) suggestions[id] = { ambiguous: true, reason: "Multiple matches. Choose one column." };
  }
  const convention = mapping.debit || mapping.credit ? "split" : mapping.direction ? "direction" : "signed";
  return { headers, mapping, suggestions, convention };
}

export function detectReport(rows, bank) {
  let best = { score: -1 };
  const types = bank ? ["bank_statement"] : ["trade_book", "holdings_snapshot", "broker_ledger"];
  rows.slice(0, 25).forEach((row, index) => {
    if (!row.some(text) || row.length > 100) return;
    for (const report of types) {
      const { mapping, suggestions } = layout(row, report);
      const score = Object.keys(mapping).length + Object.keys(suggestions).length;
      if (score > best.score) best = { score, index, report };
    }
  });
  if (best.score < 0) throw Error("No header");
  return best;
}

function day(value, format, date1904) {
  return statementDay(value, date1904, format) || "";
}

const canonical = {
  trade_book: ["Trade ID", "Date", "Symbol", "Currency", "Side", "Shares", "Price", "Fees", "Exchange", "Execution time", "Settlement date"],
  holdings_snapshot: ["Name", "Current Value", "Symbol", "Quantity", "Avg Price", "LTP", "ISIN", "Exchange", "Type", "Currency", "As of"],
  split: ["Date", "Narration", "Debit", "Credit", "Ref No", "Currency"],
  signed: ["Date", "Narration", "Amount", "Ref No", "Currency"],
  direction: ["Date", "Narration", "Amount", "Dr/Cr", "Ref No", "Currency"],
};

export function normalizeReport({ rows, date1904 }, { report, index, mapping, convention, format, zeroFees, combineFees }) {
  const header = rows[index];
  const { headers, suggestions } = layout(header, report);
  const columns = {};
  const used = new Set();
  for (const { id, label, required } of reports[report]) {
    const i = headers.indexOf(mapping[id]);
    if (i < 0 && required) throw Error("Map " + label + " before review.");
    if (i < 0) continue;
    if (used.has(i)) throw Error("Use a different column for each field.");
    columns[id] = i;
    used.add(i);
  }
  const trades = report === "trade_book";
  const holdings = report === "holdings_snapshot";
  const split = convention === "split";
  const directed = convention === "direction";
  const fees = trades && feeComponents(header);
  if (trades && suggestions.time && !mapping.time) throw Error("Choose one execution time column.");
  if (trades && settlementHeaders.includes(heading(header[columns.date]))) {
    throw Error("Map the trade date separately from the settlement date.");
  }
  if (trades && suggestions.settlement && columns.settlement === undefined) throw Error("Choose one settlement date column.");
  if (trades && fees.parts.some(part => used.has(part.index))) {
    throw Error("An itemized charge cannot be used as a trade field or total fees.");
  }
  if (trades && columns.fee === undefined) {
    if (fees.ambiguous) throw Error("Check overlapping or unrecognized charges and provide a total fees column.");
    const confirmed = fees.parts.length ? combineFees && !zeroFees : zeroFees && !combineFees;
    if (!confirmed) {
      throw Error("Confirm the itemized fees or map total fees. Only confirm zero for reports without charges.");
    }
  }
  if (holdings && !mapping.name && !mapping.symbol) throw Error("Map a security name or symbol.");
  if (!trades && !holdings) {
    if (!mapping.balance && suggestions.balance) {
      throw Error("Choose one running balance column from the possible matches.");
    }
    if (split ? !mapping.debit || !mapping.credit || mapping.amount || mapping.direction
      : !mapping.amount || mapping.debit || mapping.credit || directed !== Boolean(mapping.direction)) {
      throw Error("Match the amount columns to the chosen convention. Clear unused fields.");
    }
    if (convention === "signed" && header.some(h => direction.aliases.includes(heading(h)))) {
      throw Error("Use Amount with direction for this report.");
    }
  }
  const segments = header.flatMap((h, i) => ["segment", "instrument type", "exchange segment"].includes(heading(h)) ? [i] : []);
  const currencies = header.flatMap((h, i) => currency.aliases.includes(heading(h)) ? [i] : []);
  const foreign = [...used].some(i => /\b(usd|eur|gbp|aed|jpy|cad|aud|sgd)\b|[$€£]/i.test(header[i]));
  if (columns.currency !== undefined) currencies.push(columns.currency);
  const table = [canonical[trades || holdings ? report : convention]];
  if (!trades && !holdings && mapping.balance) table[0] = [...table[0], "Balance"];
  const lines = [];
  for (let i = index + 1; i < rows.length; i++) {
    const cells = rows[i];
    if (!cells.some(text)) continue;
    if (lines.length >= 2000) throw Error("Choose up to 2,000 report rows.");
    if (cells.length !== header.length) throw Error("Check the column count on line " + (i + 1) + ".");
    const get = key => cells[columns[key]] ?? "";
    const unsupported = foreign || currencies.some(c => text(cells[c]) && !/^inr$/i.test(text(cells[c])));
    const unit = unsupported ? "Unsupported" : "INR";
    let row;
    if (trades) {
      if (segments.some(c => text(cells[c]) && !/^(?:(?:nse|bse) ?)?(?:equity|eq|cm|cash|stock|stocks)$/.test(words(cells[c])))) {
        throw Error("Only equity trades are supported. Check the segment on line " + (i + 1) + ".");
      }
      const side = text(get("side")).toLowerCase();
      row = [get("reference"), get("date"), get("symbol"), unit, side === "b" ? "buy" : side === "s" ? "sell" : side,
        get("quantity"), get("price"), mapping.fee ? get("fee") : combineFees ? sumCharges(cells, fees.parts) : "0",
        get("exchange"), get("time"), get("settlement")];
    } else if (holdings) {
      row = [get("name") || get("symbol"), get("value"), get("symbol"), get("quantity"), get("average"),
        get("price"), get("isin"), get("exchange"), get("type"), unit,
        text(get("asOf")) ? day(get("asOf"), format, date1904) || "Invalid" : ""];
    } else {
      const summary = !text(get("date")) && /^(?:opening balance|closing balance|balance brought forward|brought forward|carried forward|b\/f|c\/f|total|statement summary)\s*:?$/i.test(text(get("name")));
      if (!summary && directed && !text(get("direction"))) throw Error("Missing direction on line " + (i + 1) + ".");
      const amounts = split ? [get("debit"), get("credit")] : directed ? [get("amount"), get("direction")] : [get("amount")];
      row = [summary ? "" : day(get("date"), format, date1904) || "Invalid", get("name"), ...amounts, get("reference"), unit];
      if (mapping.balance) row.push(get("balance"));
    }
    lines.push(i + 1);
    table.push(row);
  }
  const result = trades ? parseBrokerRows(table, date1904, undefined, format || "dmy") : holdings ? parseHoldingRows(table) : parseStatementRows(table);
  if (!result.length) throw Error("No report entries found.");
  return result.map(row => {
    const unsupported = trades && row.currency !== "INR";
    const entry = { ...row, line: lines[row.line - 2], report };
    if (trades && combineFees && !mapping.fee && table[row.line - 1][canonical.trade_book.indexOf("Fees")] === null) {
      return { ...entry, error: "Check itemized fees. Use nonnegative amounts to two places, including zero." };
    }
    return unsupported ? { ...entry, error: "Only INR values are supported" } : entry;
  });
}
