import { categoryKind, clean } from "./plan";
import { cashKey } from "../accounts/book";
import { cashAmount, cashUnit } from "./cashFlow";
import { formatBalance } from "../../utils/formatting";

const normalize = text => clean(text).toLowerCase();

export function rulePreview({ moneyPlan, allIncomes, allExpenses }, draft) {
  const catalog = new Map(moneyPlan.categories.map(item => [item.id, item]));
  const target = catalog.get(draft.categoryId);
  const pattern = normalize(draft.pattern);
  if (!pattern || !target || target.archived || target.kind !== draft.direction) {
    throw Error("Enter a description and select an active category.");
  }
  const priority = Number(draft.priority ?? moneyPlan.rules.length);
  if (draft.priority === "" || !Number.isSafeInteger(priority) || priority < 0) {
    throw Error("Enter a whole-number priority of zero or more.");
  }
  const competing = moneyPlan.rules.filter(rule => rule.enabled && rule.direction === draft.direction &&
    rule.categoryId !== target.id && !catalog.get(rule.categoryId).archived);
  const rows = [];
  for (const [group, entries] of [["incomes", allIncomes], ["expenses", allExpenses]]) {
    const seen = new Set();
    const duplicate = new Set();
    for (const row of entries) {
      if (seen.has(row.id)) duplicate.add(row.id);
      seen.add(row.id);
    }
    for (const row of entries) {
      const name = normalize(row.name);
      if (categoryKind(group, row.cashTreatment) !== draft.direction || !name.includes(pattern)) continue;
      const invalid = !(Number.isSafeInteger(row.id) || (typeof row.id === "string" && row.id.trim()));
      const matches = competing.filter(rule => name.includes(normalize(rule.pattern)));
      const higher = matches.some(rule => rule.priority < priority);
      const tied = matches.some(rule => rule.priority === priority);
      const conflictReason = invalid || duplicate.has(row.id) ? "Skipped, entry ID unavailable or repeated"
        : row.categoryId ? "Skipped, already categorized"
        : higher ? "Skipped, higher priority rule" : tied ? "Equal priority. Select to use this category." : "";
      const blocked = Boolean(invalid || duplicate.has(row.id) || row.categoryId || higher);
      const value = cashAmount(row);
      const id = cashKey(group, row.id);
      rows.push({ blocked, id: blocked ? "skip-" + rows.length : id, description: row.name,
        date: row.date || row.month, currentCategoryLabel: catalog.get(row.categoryId)?.name,
        ambiguous: Boolean(conflictReason && !row.categoryId), conflictReason, selected: !conflictReason,
        amountLabel: value === null ? "Check amount" : formatBalance(value, cashUnit(row)) });
    }
  }
  return rows;
}
