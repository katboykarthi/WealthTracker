import { display } from "../accounts/book";
import { uniqueAssetIds } from "./identity";

export const regions = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America", "Global / mixed"];

// Only explicit choices in this review have geographic meaning. Currency and listing are insufficient.
export function exposure(assets, currency, scope, assignments) {
  const eligible = uniqueAssetIds(assets);
  const groups = new Map();
  let total = 0;
  for (const row of assets) {
    if (row.currency !== currency || (scope === "equity" && row.typeId !== "stocks")) continue;
    if (!Number.isSafeInteger(row.amountMinor) || row.amountMinor < 0 || !Number.isSafeInteger(total + row.amountMinor)) {
      return { state: "error", errorMessage: "Review missing or invalid holding values before calculating exposure." };
    }
    total += row.amountMinor;
    const choice = eligible.has(row.id) && assignments.get(row.id);
    const id = regions.includes(choice) ? choice : "unknown";
    const group = groups.get(id) ?? { id, count: 0, value: 0 };
    group.count++;
    group.value += row.amountMinor;
    groups.set(id, group);
  }
  const share = value => total ? value / total * 100 : undefined;
  const label = value => total ? share(value).toFixed(1) + "%" : "No weight";
  return {
    totalLabel: display(total, currency),
    unassignedShareLabel: groups.has("unknown") ? label(groups.get("unknown").value) : "",
    regions: Array.from(groups.values(), ({ id, count, value }) => ({
      id, count, label: id === "unknown" ? "Unknown / unassigned" : id, unknown: id === "unknown",
      valueLabel: display(value, currency), percent: share(value), percentLabel: label(value),
    })),
  };
}

export function savedRegions(assets) {
  const valid = uniqueAssetIds(assets);
  return new Map(assets.filter(row => valid.has(row.id) && regions.includes(row.exposureRegion))
    .map(row => [row.id, row.exposureRegion]));
}

export function regionBatch(assets, currency, choices) {
  const valid = uniqueAssetIds(assets);
  const changes = new Map();
  for (const row of assets) {
    if (row.currency !== currency || !valid.has(row.id) || !choices.has(row.id)) continue;
    const value = choices.get(row.id);
    if (value === (row.exposureRegion ?? "")) continue;
    if (!row.record || row.record.id !== row.id || (value !== "" && !regions.includes(value))) {
      throw Error("Review the holding and region before saving.");
    }
    const updated = { ...row.record };
    if (value) updated.exposureRegion = value;
    else delete updated.exposureRegion;
    changes.set(row.record, updated);
  }
  return { changes, additions: [] };
}
