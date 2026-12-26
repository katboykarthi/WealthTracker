import { getMonthValueFromEntry } from "../../utils/dateFilters";
import { parsePaise } from "../../utils/amounts";
import { display } from "../accounts/book";
import { cashTotals, cashUnit, reportGroups } from "./cashFlow";

export function budgetRows({ moneyPlan, allIncomes, allExpenses }, month, currency) {
  const selected = row => cashUnit(row) === currency && getMonthValueFromEntry(row) === month;
  const { purchases, refunds } = reportGroups(allIncomes.filter(selected), allExpenses.filter(selected));
  const limits = new Map(moneyPlan.limits.filter(row => row.month === month && row.currency === currency)
    .map(row => [row.categoryId, row]));
  const categories = moneyPlan.categories.filter(row => row.kind === "expense");
  const buckets = new Map(categories.map(row => [row.id, []]));
  buckets.set("", []);
  for (const row of [...purchases, ...refunds]) (buckets.get(row.categoryId) ?? buckets.get("")).push(row);
  const credits = new Set(refunds);
  const label = value => Number.isSafeInteger(value) ? display(value || 0, currency) : "Review amounts";
  return [...categories, { id: "", name: "Unassigned" }].map(({ id, name, archived }) => {
    const entries = buckets.get(id);
    const returned = entries.filter(row => credits.has(row));
    const { expense } = cashTotals(returned, entries.filter(row => !credits.has(row)));
    const spent = expense === null ? null : Math.round(expense * 100);
    const limit = limits.get(id);
    const total = limit && limit.limitMinor + limit.carryMinor;
    const percent = total && spent !== null ? Math.max(0, spent / total * 100) : null;
    return { categoryId: id, categoryName: name + (archived ? " (archived)" : ""), archived, limit, spent,
      refundLabel: returned.length ? label(Math.round(Math.abs(cashTotals(returned, []).expense ?? NaN) * 100)) : null,
      remainingLabel: total && spent !== null ? label(Math.abs(total - spent)) : null,
      spentLabel: label(spent), totalLabel: label(spent), limitLabel: total && label(total),
      status: spent < 0 ? "credit" : !total ? "unset" : spent === null ? "unset" : spent > total ? "exceeded"
        : spent <= 0 ? "no_spend" : percent >= 80 ? "near" : "within",
      percent, entryCount: entries.length, entries: entries.map((row, index) => ({
        id: String(index), name: row.name, date: row.date || month, amountLabel: label(parsePaise(row.amount)),
        treatmentLabel: credits.has(row) ? "Refund" : "Purchase",
      })) };
  }).filter(row => row.entryCount || row.limit || (row.categoryId && !row.archived));
}

export function copyLimits(cash, month, currency, carry) {
  const [year, number] = month.split("-").map(Number);
  const previous = number === 1 ? (year - 1) + "-12" : year + "-" + String(number - 1).padStart(2, "0");
  return budgetRows(cash, previous, currency).filter(row => row.limit && !row.archived)
    .map(({ limit, spent }) => {
      if (carry && spent === null) throw Error("Review last month's amounts before carrying unused funds.");
      // Carry one month's unused base only. Credits never create additional allowance.
      const carryMinor = carry ? Math.max(0, limit.limitMinor - Math.max(0, spent)) : 0;
      if (!Number.isSafeInteger(limit.limitMinor + carryMinor)) throw Error("Combined limit is too large.");
      return { ...limit, month, carryMinor };
    });
}
