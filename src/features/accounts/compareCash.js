import { uniqueAssetIds } from "../wealth/identity";
import { display, scales } from "./book";

// Holdings are projected at two decimals. Never compare balances at a different scale.
export function cashComparison(account, holdings) {
  if (!account || account.archived || scales[account.currency] !== 2) return null;
  const unique = uniqueAssetIds(holdings);
  return holdings.filter(row => row.typeId === "cash" && row.currency === account.currency).map(row => {
    const difference = account.balance - row.amountMinor;
    const valid = unique.has(row.id) && Number.isSafeInteger(row.amountMinor) &&
      Number.isSafeInteger(account.balance) && Number.isSafeInteger(difference);
    return { name: row.name, value: row.amountMinor, difference: valid ? difference || 0 : null };
  });
}

export function cashReview(account, holdings) {
  const rows = cashComparison(account, holdings);
  if (!rows) return null;
  const label = value => Number.isSafeInteger(value) ? display(value || 0, account.currency) : "Review amount";
  let total = 0;
  const assets = rows.map(({ name, value, difference }, index) => {
    const valid = difference !== null && total !== null && Number.isSafeInteger(total + value);
    total = valid ? total + value : null;
    return { id: String(index), name, balanceLabel: label(value),
      note: difference === null ? "Review identity and amount" : "Account minus asset / " + label(difference) };
  });
  const difference = total === null || !rows.length ? null : account.balance - total;
  const requiresReview = rows.length > 0 && !Number.isSafeInteger(difference);
  return { assets, assetsTotalLabel: label(total), requiresReview,
    differenceLabel: requiresReview || !rows.length ? "" : label(difference) };
}
