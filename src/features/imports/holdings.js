/* global BigInt */
import { invalidNickname } from "./history";

const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const sameName = (a, b) => normalize(a.name) === normalize(b.name);

// Only offer an update when exactly one record and one file row match.
// A different account, type, currency or explicit ISIN cannot be a name match.
export function reviewHoldings(rows, assets, account, mode) {
  const available = assets.filter(asset => (!asset.currency || asset.currency === "INR") &&
    (!asset.holdingImport?.account || normalize(asset.holdingImport.account) === normalize(account)));
  const matches = new Map();
  const keys = new Map();
  const entries = rows.map(row => {
    if (row.error) return row;
    const related = available.filter(asset => asset.typeId === row.typeId);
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
    return { ...row, duplicate, existing: mode === "update" ? row.match : null };
  });
}

// Round a decimal product to paise once, before converting to legacy rupees.
function costInPaise(quantity, price) {
  const scale = value => (value.split(".")[1] || "").length;
  const divisor = BigInt(10) ** BigInt(scale(quantity) + scale(price));
  const product = BigInt(quantity.replace(".", "")) * BigInt(price.replace(".", ""));
  return Number((product * BigInt(100) + divisor / BigInt(2)) / divisor);
}

function holding(row, account, source, batchId, importedAt) {
  const { existing, typeId, name, minor, isin, symbol, exchange } = row;
  const value = minor / 100;
  const item = {
    ...existing, id: existing?.id ?? batchId + "/" + row.line, currency: "INR",
    typeId, name, value, source, holdingImport: { account, batchId, importedAt },
  };
  if (isin) item.isin = isin;
  if (symbol) item.symbol = symbol;
  if (exchange) item.exchange = exchange;
  const fund = typeId === "mutual_funds";
  if (fund || typeId === "stocks") {
    const units = fund ? "units" : "shares";
    const price = fund ? "avgNav" : "avgPrice";
    if (row.quantity) item[units] = Number(row.quantity);
    if (row.average) item[price] = Number(row.average);
    if (row.cmp || item[units] > 0) {
      item.cmp = row.cmp ? Number(row.cmp) : value / item[units];
      // File import time is not a market quote timestamp.
      delete item.priceUpdatedAt;
    }
    if (row.quantity && row.average) {
      item.invested = costInPaise(row.quantity, row.average) / 100;
    } else if ((row.quantity || row.average) && item[units] > 0 && item[price] > 0) {
      item.invested = Number((item[units] * item[price]).toFixed(2));
    }
  }
  if (Number.isFinite(item.invested)) {
    item.pnl = Number((value - item.invested).toFixed(2));
    item.pnlPct = item.invested > 0 ? item.pnl / item.invested * 100 : 0;
  }
  return item;
}

export function holdingsBatch(selected, account, source, batchId, importedAt = new Date().toISOString()) {
  if (invalidNickname(account) || !batchId || !selected.length) throw Error("Missing import details");
  const changes = new Map();
  const additions = [];
  for (const row of selected) {
    if (row.error || !Number.isSafeInteger(row.minor) || row.minor <= 0 || changes.has(row.existing)) {
      throw Error("Invalid selection");
    }
    const item = holding(row, account, source, batchId, importedAt);
    if (row.existing) changes.set(row.existing, item);
    else additions.push(item);
  }
  return { changes, additions };
}
