import { invalidNickname } from "./history";
import { withHoldingUndo } from "./holdingUndo";
import { uniqueAssetIds } from "../wealth/identity";
import { Amount, decimal, minor, moneyFields, sameNumber, storedDecimal } from "../wealth/amounts";

const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const sameName = (a, b) => normalize(a.name) === normalize(b.name);

// Only offer an update when exactly one record and one file row match.
// A different account, type, currency or explicit ISIN cannot be a name match.
export function reviewHoldings(rows, assets, account, mode) {
  const unique = uniqueAssetIds(assets);
  const available = assets.filter(asset => (!asset.currency || asset.currency === "INR") &&
    (!asset.holdingImport?.account || normalize(asset.holdingImport.account) === normalize(account)));
  const matches = new Map();
  const keys = new Map();
  const entries = rows.map(row => {
    if (row.error) return row;
    const related = available.filter(asset => asset.typeId === row.typeId);
    if (row.typeId === "stocks" && related.some(asset => Array.isArray(asset.trades) &&
      asset.trades.some(trade => trade?.broker && normalize(trade.broker.account) === normalize(account)) &&
      ((row.isin && row.isin === asset.isin) || [row.symbol, row.name].some(value => value &&
        [normalize(asset.name), normalize(asset.symbol)].includes(normalize(value)))))) {
      return { ...row, error: "This position already has broker trades. Check the shares in Assets." };
    }
    const exact = row.isin ? related.filter(asset => asset.isin === row.isin) : [];
    const candidates = exact.length ? exact : related.filter(asset => sameName(asset, row) &&
      !(asset.isin && row.isin));
    const match = candidates.length === 1 ? candidates[0] : null;
    if (match) matches.set(match, (matches.get(match) || 0) + 1);
    const key = JSON.stringify([row.typeId, row.isin || normalize(row.name)]);
    keys.set(key, (keys.get(key) || 0) + 1);
    return { ...row, key, match, byIsin: Boolean(exact.length), ambiguous: candidates.length > 1 };
  });
  return entries.map(row => {
    if (row.error) return row;
    const repeated = keys.get(row.key) > 1 || matches.get(row.match) > 1;
    const duplicate = Boolean(repeated || row.match || row.ambiguous);
    if (mode === "update" && (row.ambiguous || repeated)) {
      return { ...row, error: "Multiple possible lots. Use Append to select separate holdings." };
    }
    if (mode === "update" && row.match && !unique.has(row.match.id)) {
      return { ...row, error: "Missing or repeated holding ID. Use Append for a separate holding." };
    }
    if (mode === "update" && row.match?.monthlyPlan) {
      return { ...row, error: "This holding has instalments. Update the plan in Assets." };
    }
    if (mode === "update" && row.match?.trades !== undefined) {
      return { ...row, error: "This stock has trade history. Review shares and update its market price in Assets." };
    }
    return { ...row, duplicate, existing: mode === "update" ? row.match : null };
  });
}

function holding(row, account, source, batchId, importedAt) {
  const { existing, typeId, name, isin, symbol, exchange } = row;
  const value = row.minor / 100;
  const item = {
    ...existing, id: existing?.id ?? batchId + "/" + row.line, currency: "INR",
    typeId, name, value, source, holdingImport: { account, batchId, importedAt },
  };
  if (isin) item.isin = isin;
  if (symbol) item.symbol = symbol;
  if (exchange) item.exchange = exchange;
  // A new statement replaces the old valuation, including its provenance.
  delete item.priceUpdatedAt;
  delete item.priceAsOf;
  delete item.priceSource;
  delete item.quoteListing;
  if (typeId === "fd") item.valuationMode = "recorded";
  const fund = typeId === "mutual_funds";
  if (fund || typeId === "stocks") {
    // Only explicit report fields belong here. The working price below may be derived or refreshed.
    item.holdingImport.report = { currency: "INR", valueMinor: row.minor,
      ...(row.cmp ? { price: String(row.cmp) } : {}), ...(row.asOf ? { asOf: row.asOf } : {}) };
    const units = fund ? "units" : "shares";
    const price = fund ? "avgNav" : "avgPrice";
    const changedUnits = row.quantity && !sameNumber(row.quantity, item[units]);
    if (row.quantity) item[units] = storedDecimal(decimal(row.quantity));
    if (row.average) item[price] = storedDecimal(decimal(row.average));
    const quantity = decimal(item[units]);
    const average = decimal(item[price]);
    if (row.cmp) item.cmp = storedDecimal(decimal(row.cmp));
    else if (quantity?.gt(0)) item.cmp = storedDecimal(new Amount(value).div(quantity).toDecimalPlaces(18));
    if (changedUnits || row.average) {
      const cost = quantity && average && minor(quantity.times(average));
      item.invested = cost ? cost / 100 : null;
    }
  }
  if (item.invested != null || item.pnl != null || item.pnlPct != null) {
    Object.assign(item, moneyFields(row.minor, minor(decimal(item.invested)) || null));
  }
  return withHoldingUndo(item, existing);
}

export function holdingsBatch(selected, account, source, batchId, importedAt = new Date().toISOString()) {
  if (invalidNickname(account) || !batchId || !selected.length) throw Error("Missing import details");
  const changes = new Map();
  const additions = [];
  for (const row of selected) {
    if (row.error || row.existing?.monthlyPlan || row.existing?.trades !== undefined || !Number.isSafeInteger(row.minor) ||
        row.minor <= 0 || changes.has(row.existing)) {
      throw Error("Invalid selection");
    }
    const item = holding(row, account, source, batchId, importedAt);
    if (row.existing) changes.set(row.existing, item);
    else additions.push(item);
  }
  return { changes, additions };
}
