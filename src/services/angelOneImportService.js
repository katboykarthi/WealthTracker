import { ASSET_TYPES } from "../constants";
import { localDay } from "../features/wealth/calendar";
import { statementAmount, statementDay } from "../features/imports/statement";
import { decimal, minor as costMinor } from "../features/wealth/amounts";
import { sanitizeInput } from "../utils/security";
import { readImportFile } from "./importFile";

const text = value => String(value ?? "").trim();
const header = value => text(value).toLowerCase().replace(/\./g, "").replace(/\s+/g, " ")
  .replace(/\s*(?:\((?:in )?(?:rs|inr|₹)\)|rs|inr|₹)$/, "").trim();

function columns(row) {
  const names = row.map(header);
  function find(...keys) {
    for (const key of keys) {
      const index = names.indexOf(key);
      if (index >= 0) return index;
    }
    return -1;
  }
  const symbol = find("symbol", "trading symbol", "trading symbol / security name", "tradingsymbol", "ticker");
  const name = find("scrip name", "security name", "company name", "stock name", "name", "scrip", "security", "company");
  return {
    name: name < 0 ? symbol : name, symbol,
    type: find("asset type", "type", "segment", "product"),
    value: find("current value", "market value", "present value", "value"),
    quantity: find("qty", "quantity", "holdings", "holding qty", "holding quantity", "total qty", "units"),
    cmp: find("ltp", "last traded price", "current price", "cmp", "market price", "nav"),
    average: find("avg cost", "average cost", "avg price", "average price", "avg purchase price", "buy avg", "cost price"),
    isin: find("isin", "isin code"), exchange: find("exchange", "exch", "market"),
    currency: find("currency"),
    asOf: find("as of", "as on", "as on date", "as of date", "price date", "valuation date", "nav date", "report date"),
  };
}

function assetType(raw, standard) {
  const type = text(raw).toLowerCase();
  const known = ASSET_TYPES.find(item => item.id === type || item.label.toLowerCase() === type);
  if (known) return known.id;
  if (!type) return standard ? "other" : "stocks";
  if (/mutual|\bmf\b/.test(type)) return "mutual_funds";
  if (/gold|silver/.test(type)) return "gold";
  if (/equity|shares?|stocks?|\b(?:eq|etf|cnc|nse|bse)\b/.test(type)) return "stocks";
  return null;
}

// Keep the decimal text until the legacy asset boundary. In particular, never
// interpret a negative quantity as a long position or round it to whole units.
function optionalDecimal(raw) {
  const value = text(raw).replace(/^(?:rs\.?|inr|₹)\s*/i, "");
  if (!value || value === "-") return "";
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,12})?$/.test(value)) return null;
  const result = value.replace(/,/g, "").replace(/^0+(?=\d)/, "");
  const amount = decimal(result);
  return amount?.gt(0) && amount.lte(999999999999) ? result : null;
}

export function parseHoldingRows(rows, standard = false, date1904 = false, today = localDay()) {
  const index = rows.slice(0, 25).findIndex(row => {
    const col = columns(row);
    return col.name >= 0 && col.value >= 0;
  });
  if (index < 0) throw Error("Missing holding columns");
  const col = columns(rows[index]);
  const parsed = [];
  for (let i = index + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row.some(text)) continue;
    const rawName = text(row[col.name]);
    if (/^(?:(?:grand |sub )?total|overall|net holdings? value|(?:net )?portfolio value)\s*:?$/i.test(rawName)) continue;
    const name = sanitizeInput(rawName);
    const typeId = assetType(row[col.type], standard);
    const minor = statementAmount(row[col.value]);
    const quantity = optionalDecimal(row[col.quantity]);
    const cmp = optionalDecimal(row[col.cmp]);
    const asOf = statementDay(row[col.asOf], date1904);
    const average = optionalDecimal(row[col.average]);
    const isin = text(row[col.isin]).toUpperCase();
    const symbol = sanitizeInput(row[col.symbol]).toUpperCase();
    const exchange = sanitizeInput(row[col.exchange]).toUpperCase();
    const currency = text(row[col.currency]).toUpperCase();
    let error = "";
    if (row.slice(rows[index].length).some(text)) error = "Unexpected columns";
    else if (!name || rawName.length > 255) error = "Check holding name";
    else if (!typeId) error = "Unknown asset type";
    else if (currency && currency !== "INR") error = "Only INR values are supported";
    else if (text(row[col.asOf]) && (!asOf || asOf > today)) error = "Check report date";
    else if (!(minor > 0)) error = "Check current value";
    else if (isin && !/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)) error = "Check ISIN";
    else if ([quantity, cmp, average].includes(null)) error = "Check quantity and prices";
    else if (quantity && average && costMinor(decimal(quantity).times(average)) === null) error = "Cost is too large";
    parsed.push({ line: i + 1, name, typeId, minor, quantity, cmp, asOf, average, isin, symbol, exchange, error });
    if (parsed.length > 2000) throw Error("Too many holdings");
  }
  return parsed;
}

export async function parseAngelOneHoldingsFile(file, standard = false) {
  const { rows, date1904 } = await readImportFile(file);
  return parseHoldingRows(rows, standard, date1904);
}
