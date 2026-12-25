import { categories, validTargets } from "./targets";

// Use integer products even for large portfolios. Distribute leftover minor
// units by largest remainder, with display order as the stable tie-breaker.
function distribute(amount, weights) {
  if (!amount) return weights.map(() => 0);
  const divisor = BigInt(weights.reduce((a, b) => a + b, 0));
  const products = weights.map(weight => BigInt(amount) * BigInt(weight));
  const result = products.map(value => Number(value / divisor));
  const extra = amount - result.reduce((a, b) => a + b, 0);
  const order = products.map((value, i) => ({ i, remainder: Number(value % divisor) }));
  order.sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < extra; i++) result[order[i].i]++;
  return result;
}

export function rebalance(assets, currency, targets, contribution, additionsOnly) {
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  if (!validTargets(targets) || !valid(contribution) || !["INR", "USD"].includes(currency)) return null;
  const balances = categories.map(() => 0);
  let total = contribution;
  for (const row of assets) {
    if (row.currency !== currency || !valid(row.amountMinor)) return null;
    const index = categories.findIndex(item => item.assetIds.includes(row.typeId));
    balances[index < 0 ? categories.findIndex(item => item.id === "other") : index] += row.amountMinor;
    total += row.amountMinor;
  }
  if (!valid(total) || !total) return null;
  const target = distribute(total, categories.map(item => targets[item.id]));
  const gaps = target.map((value, i) => value - balances[i]);
  // Positive gaps always sum to at least the contribution because the gaps
  // net to that contribution. No addition can exceed its rounded target gap.
  const changes = additionsOnly ? distribute(contribution, gaps.map(value => Math.max(0, value))) : gaps;
  const rows = categories.map(({ id, label }, i) => ({
    id, label, current: balances[i], target: target[i], percent: targets[id],
    change: changes[i], after: balances[i] + changes[i],
  })).filter(row => row.current || row.percent);
  const reductions = changes.reduce((sum, change) => change < 0 ? sum - change : sum, 0);
  return { total, rows, reductions, additions: contribution + reductions };
}
