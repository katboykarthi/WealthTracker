import { runTransaction, serverTimestamp } from "firebase/firestore";
import { changePlan, checkAssignments, readPlan } from "../../features/money/plan";
import { cashKey, emptyBook, readBook } from "../../features/accounts/book";
import { equal } from "./equal";
import { checkImportCapacity } from "./capacity";
import { statementPairPatch } from "../../features/money/statementPairs";
import { scheduledMonth } from "../../features/money/occurrences";

function stale() {
  throw Object.assign(Error("Records changed. Reload and review the latest values."), { code: "plan-stale" });
}

export function assignmentPatch(baseline, assignments) {
  const remaining = new Map(assignments.map(item => [item.key, item.categoryId]));
  if (!remaining.size || remaining.size !== assignments.length) stale();
  const patch = {};
  for (const group of ["incomes", "expenses"]) {
    const rows = baseline[group];
    const seen = new Set();
    const next = rows.map(row => {
      if (!row || !(Number.isSafeInteger(row.id) || (typeof row.id === "string" && row.id.trim()))) return row;
      const key = cashKey(group, row.id);
      if (!remaining.has(key)) return row;
      if (seen.has(key) || row.cashTreatment === "transfer") stale();
      seen.add(key);
      const categoryId = remaining.get(key);
      const result = { ...row };
      if (categoryId === null) delete result.categoryId;
      else {
        if (!categoryId) stale();
        result.categoryId = categoryId;
      }
      return result;
    });
    if (seen.size) {
      checkAssignments(baseline.moneyPlan, group, next, rows);
      if (!equal(next, rows)) patch[group] = next;
      for (const key of seen) remaining.delete(key);
    }
  }
  if (remaining.size) stale();
  return patch;
}

export function saveMoneyPlan(db, ref, baseline, action, active) {
  const pairing = action.type === "pairStatement";
  const editingCash = pairing || action.type === "assign";
  const patch = pairing ? statementPairPatch(baseline, action)
    : editingCash ? assignmentPatch(baseline, action.assignments)
    : { moneyPlan: changePlan(baseline.moneyPlan, action) };
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!active() || !snapshot.exists()) stale();
    const raw = snapshot.data();
    const plan = readPlan(raw.moneyPlan);
    if (action.type === "setContributions" && !equal(raw.assets ?? [], baseline.assets)) stale();
    if (!editingCash && equal(plan, patch.moneyPlan)) return patch;
    if (!equal(plan, baseline.moneyPlan)) stale();
    if (pairing && (!equal(raw.accountBook ?? emptyBook, baseline.accountBook) ||
      !equal(raw.liabilities ?? [], baseline.liabilities))) stale();
    if (editingCash) {
      const groups = ["incomes", "expenses"];
      if (groups.every(key => equal(raw[key] ?? [], patch[key] ?? baseline[key]))) return patch;
      if (!groups.every(key => equal(raw[key] ?? [], baseline[key]))) stale();
    }
    if (action.type === "setLimits" && action.fromPrevious &&
        ["incomes", "expenses"].some(key => !equal(raw[key] ?? [], baseline[key]))) stale();
    if (action.type === "skip") {
      const state = readBook(raw.accountBook ?? emptyBook);
      const template = state.templates.get(action.id);
      if (!template || !scheduledMonth(template, action.month) || state.posted.has(action.id + action.month)) stale();
    }
    checkImportCapacity(ref.path ?? ref, raw, patch);
    tx.update(ref, { ...patch, updatedAt: serverTimestamp() });
    return patch;
  });
}
