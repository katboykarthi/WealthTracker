import { uniqueAssetIds } from "../wealth/identity";
import { scales } from "./book";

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
