import { cashMinor } from "./cashFlow";
import { readableDescription } from "./readableDescription";
import { incomeTypes } from "./records";

const INCOME_TYPE_LABELS = Object.fromEntries(incomeTypes);

/**
 * Groups income or expense records into top buckets + "Other" using exact
 * integer minor units. Skips transfers/refunds and returns [] when any row
 * has an invalid amount so callers never display misleading percentages.
 */
export function buildDistribution(rows = [], { kind = "expense", categories = [], limit = 3 } = {}) {
  const map = new Map();
  let totalMinor = 0;

  for (const row of rows) {
    if (row?.cashTreatment === "transfer" || (kind === "income" && row?.cashTreatment === "refund")) continue;
    const minor = cashMinor(row);
    if (minor === null || minor <= 0) return [];

    let label = "Other";
    if (kind === "income") {
      label = INCOME_TYPE_LABELS[row.incomeType] || readableDescription(row.name, row.displayName).title;
    } else if (row.categoryId) {
      label = categories.find(item => item.id === row.categoryId)?.name || "Uncategorized";
    } else {
      label = readableDescription(row.name, row.displayName).title || "Uncategorized";
    }

    const next = (map.get(label) || 0) + minor;
    if (!Number.isSafeInteger(next)) return [];
    map.set(label, next);
    totalMinor += minor;
    if (!Number.isSafeInteger(totalMinor)) return [];
  }

  if (!totalMinor) return [];

  const sorted = [...map.entries()]
    .map(([label, minor]) => ({ key: label, label, minor, value: minor / 100 }))
    .sort((a, b) => b.minor - a.minor || a.label.localeCompare(b.label));

  if (sorted.length <= limit + 1) return sorted;
  const top = sorted.slice(0, limit);
  const restMinor = sorted.slice(limit).reduce((sum, item) => sum + item.minor, 0);
  if (restMinor > 0) {
    top.push({ key: "__other__", label: "Other", minor: restMinor, value: restMinor / 100 });
  }
  return top;
}
