import { uniqueAssetIds } from "../wealth/identity";
import { parsePaise } from "../../utils/amounts";

function check(ok, message = "Review monthly contribution amounts and instruments.") {
  if (!ok) throw Object.assign(Error(message), { code: "plan-invalid" });
}

export function validateContributions(rows) {
  check(Array.isArray(rows));
  const seen = new Set();
  const totals = new Map();
  for (const row of rows) {
    check(row && Object.keys(row).length === 4);
    const { currency, assetId, name, amountMinor } = row;
    check(["INR", "USD"].includes(currency) && typeof name === "string" && name.trim() === name &&
      name.length > 0 && name.length <= 120 && !/\p{Cc}/u.test(name));
    check(assetId === null || Number.isSafeInteger(assetId) ||
      (typeof assetId === "string" && assetId.trim() && assetId.length <= 512));
    const key = JSON.stringify([currency, assetId, assetId === null ? name.normalize("NFKC").toLowerCase() : null]);
    check(!seen.has(key), "Each instrument can only appear once per currency.");
    seen.add(key);
    check(Number.isSafeInteger(amountMinor) && amountMinor > 0 && parsePaise(amountMinor / 100) === amountMinor,
      "Enter positive monthly amounts with up to two decimal places.");
    const total = (totals.get(currency) ?? 0) + amountMinor;
    check(Number.isSafeInteger(total), "Monthly total is too large.");
    totals.set(currency, total);
  }
  return totals;
}

export function eligibleHoldings(holdings, currency) {
  const unique = uniqueAssetIds(holdings);
  return holdings.filter(row => row.currency === currency && unique.has(row.id) && row.name?.trim());
}

export function reviewContributions(draft, currency, holdings) {
  const eligible = eligibleHoldings(holdings, currency);
  const rows = draft.map(({ assetId, name, amount }) => {
    const holding = eligible.find(row => row.id === assetId);
    check(assetId === null || holding, "A linked holding is unavailable. Replace or remove it before saving.");
    return { assetId, name: (holding?.name ?? name).trim(), currency, amountMinor: parsePaise(amount) };
  });
  const total = validateContributions(rows).get(currency) ?? 0;
  return { rows, total };
}
