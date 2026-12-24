import { categories } from "../../features/allocation/targets";
export { getDefaultTargets } from "../../features/allocation/targets";

export function groupAssetsByCategory(assets = []) {
  const groups = Object.fromEntries(categories.map(({ id }) => [id, []]));
  for (const asset of assets) {
    const category = categories.find(item => item.assetIds.includes(asset.typeId));
    groups[category?.id ?? "other"].push(asset);
  }
  return groups;
}

export function mapAssetsToCategories(assets) {
  const groups = groupAssetsByCategory(assets);
  return Object.fromEntries(categories.map(({ id }) =>
    [id, groups[id].reduce((sum, asset) => sum + (asset.amountMinor ?? Math.round(Number(asset.value) * 100)), 0) / 100]));
}

export function computeGaps(targets, actualValues, totalValue) {
  return categories.map(({ id, label, color }) => {
    const currValue = actualValues[id] ?? 0;
    const currPct = totalValue > 0 ? currValue / totalValue * 100 : 0;
    const tgtPct = targets[id] ?? 0;
    const tgtValue = totalValue * tgtPct / 100;
    const gapPct = totalValue > 0 ? currPct - tgtPct : 0;
    const outside = Math.abs(gapPct) > 0.5 + 1e-10;
    return {
      id, label, color, currValue, currPct, tgtPct, tgtValue, gapPct,
      actionType: outside ? (gapPct > 0 ? "reduce" : "add") : "neutral",
      actionAmount: outside ? Math.abs(currValue - tgtValue) : 0,
    };
  });
}

export function percent(value) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function generateInsights(rows) {
  if (!rows.some(row => row.currValue > 0)) return [];
  const insights = [];
  const largest = [...rows].sort((a, b) => a.gapPct - b.gapPct)[0];
  if (largest.gapPct < -2) {
    insights.push({ title: "Largest shortfall",
      detail: "The " + largest.label + " share is " + percent(-largest.gapPct) + " percentage points below target." });
  }
  for (const row of rows.filter(item => item.currPct > 40)) {
    insights.push({ title: row.label + " concentration",
      detail: percent(row.currPct) + "% of your holdings are in this category." });
  }
  const missing = rows.filter(row => row.tgtPct && !row.currValue);
  if (missing.length) insights.push({ title: "Targets without holdings",
    detail: missing.map(row => row.label).join(", ") });
  if (rows.every(row => row.actionType === "neutral")) {
    insights.push({ title: "On target", detail: "All categories are within half a percentage point of target." });
  }
  if (!insights.length) insights.push({ title: "Small differences",
    detail: "No category is more than two percentage points below target." });
  return insights;
}
