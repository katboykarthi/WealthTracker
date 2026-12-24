export const categories = [
  ["stocks", "Stocks & ETFs", 45, ["stocks"]],
  ["fixed_income", "Fixed Income", 20, ["fd", "bonds", "epf"]],
  ["mutual_funds", "Mutual Funds", 10, ["mutual_funds"]],
  ["gold", "Gold & Silver", 10, ["gold"]],
  ["real_estate", "Real Estate", 10, ["real_estate"]],
  ["cash", "Cash & Savings", 5, ["cash"]],
  ["crypto", "Crypto", 0, ["crypto"]],
  ["insurance", "Insurance", 0, ["insurance"]],
  ["commodities", "Other Commodities", 0, ["commodities"]],
  ["other", "Other", 0, ["other"]],
].map(([id, label, defaultPct, assetIds], index) => ({
  id, label, defaultPct, assetIds, color: "var(--md-sys-color-chart" + index + ")",
}));

export function getDefaultTargets() {
  return Object.fromEntries(categories.map(category => [category.id, category.defaultPct]));
}

export function validTargets(targets) {
  if (!targets || typeof targets !== "object" || Array.isArray(targets)) return false;
  return Object.keys(targets).length === categories.length &&
    categories.every(({ id }) => Object.hasOwn(targets, id) && Number.isInteger(targets[id]) &&
      targets[id] >= 0 && targets[id] <= 100) &&
    Object.values(targets).reduce((a, b) => a + b, 0) === 100;
}

export function sameTargets(a, b) {
  return categories.every(({ id }) => a[id] === b[id]);
}

// Apportion whole points by largest remainder, breaking ties in display order.
// A zero-weight category never receives a stray point from rounding.
export function redistribute(targets, id, value) {
  if (!Object.hasOwn(targets, id) || !Number.isInteger(value) || value < 0 || value > 100 ||
      targets[id] === value) return targets;
  const others = categories.filter(category => category.id !== id);
  const remaining = 100 - value;
  const previous = 100 - targets[id];
  const next = { ...targets, [id]: value };
  if (!previous) {
    next[others[0].id] = remaining;
    return next;
  }
  let leftover = remaining;
  const shares = others.map(({ id: key }) => {
    const product = targets[key] * remaining;
    next[key] = Math.floor(product / previous);
    leftover -= next[key];
    return { key, remainder: product % previous };
  });
  shares.sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < leftover; i++) next[shares[i].key]++;
  return next;
}
