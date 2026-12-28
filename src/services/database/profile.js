import { loanMatches } from "../../features/wealth/loanExpenseReview";
import { validPastSnapshot } from "../../features/wealth/historyPreview";
import { readPlan, checkAssignments } from "../../features/money/plan";
import { checkStatementPatch } from "../../features/imports/statementPosting";
import { runTransaction, serverTimestamp } from "firebase/firestore";
import { equal } from "./equal";
import { validTargets } from "../../features/allocation/targets";
import { linkChanged } from "../../features/goals/progress";
import { checkImportCapacity } from "./capacity";
import { availableCash, cashKey, matchesSource, readBook } from "../../features/accounts/book";
import { validLoanRates } from "../../features/wealth/loanRates";
import { checkTradeAppend, checkTradeLinks } from "../../features/accounts/tradeCash";

const groups = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];

export function readTracker(data) {
  const state = { phase: data.phase === "app" ? "app" : "onboarding" };
  for (const key of groups) {
    if (data[key] !== undefined && !Array.isArray(data[key])) throw Error("Unexpected collection format");
    state[key] = data[key] ?? [];
  }
  if (state.snapshots.some(row => row && Object.hasOwn(row, "historical") && !validPastSnapshot(row))) {
    throw Error("Invalid historical snapshot");
  }
  loanMatches(state);
  if (!state.liabilities.every(validLoanRates)) throw Error("Invalid loan rate changes");
  return state;
}

// Compare only the groups being written. A conflicting group blocks the full
// batch, including both sides of a statement. Identical replays are safe.
export async function writeChanges(db, ref, baseline, changes, active, { importing = false, reviewing = false } = {}) {
  if (Object.hasOwn(changes, "allocationTargets") && !validTargets(changes.allocationTargets)) {
    throw Error("Invalid allocation");
  }
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!active()) return;
    if (!snapshot.exists()) throw Error("Missing profile");
    const raw = snapshot.data();
    const tracker = readTracker(raw);
    const current = { ...tracker, allocationTargets: raw.allocationTargets };
    const settling = importing && changes.assets && Object.hasOwn(changes, "accountBook");
    const posting = importing && !changes.assets && Object.hasOwn(changes, "accountBook");
    if (settling || posting) current.accountBook = raw.accountBook;
    function conflict(key) {
      throw Object.assign(Error("The saved data changed"), {
        code: "tracker-conflict", field: key, latest: current[key],
        ...(importing && { refresh: Object.fromEntries(Object.keys(changes).map(field => [field, current[field]])) }),
        ...(!importing && key !== "allocationTargets" && { tracker }),
      });
    }
    const patch = {};
    if (posting) {
      const fields = ["accountBook", "incomes", "expenses"];
      if (fields.every(field => equal(current[field], changes[field]))) return;
      for (const field of fields) if (!equal(current[field], baseline[field])) conflict(field);
      checkStatementPatch(current, changes);
    }
    if (settling) {
      // Accept an exact retry or the full reviewed baseline. Never complete
      // one side of a mixed result from an unrelated write.
      if (equal(current.assets, changes.assets) && equal(current.accountBook, changes.accountBook)) return;
      if (!equal(current.accountBook, baseline.accountBook)) conflict("accountBook");
      if (!equal(current.assets, baseline.assets)) conflict("assets");
      checkTradeAppend(current.accountBook, changes.accountBook, current.assets, changes.assets);
    }
    for (const [key, value] of Object.entries(changes)) {
      if (!Object.hasOwn(current, key)) throw Error("Unknown tracker field");
      if (equal(current[key], value)) continue;
      if (!equal(current[key], baseline[key])) conflict(key);
      patch[key] = value;
    }
    // A goal created on another device may now depend on a holding being removed.
    // Compare the actual link so edits to independent goals can still proceed.
    if (!importing && patch.assets && !changes.goals &&
        current.goals.some(goal => linkChanged(goal, current.assets, patch.assets))) conflict("goals");
    if (patch.goals && !changes.assets &&
        patch.goals.some(goal => linkChanged(goal, baseline.assets, current.assets))) conflict("assets");
    if (!Object.keys(patch).length) return;
    if (patch.expenses || patch.liabilities) {
      if (patch.liabilities && !patch.liabilities.every(validLoanRates)) conflict("liabilities");
      const before = loanMatches(current);
      try {
        const after = loanMatches({ ...current, ...patch });
        if (before.size !== after.size || [...before].some(([key, match]) => !equal(match, after.get(key)))) {
          throw Error("Loan links require explicit review");
        }
      } catch { conflict(patch.expenses ? "expenses" : "liabilities"); }
    }
    for (const group of ["incomes", "expenses"]) {
      if (!patch[group]?.some(row => row?.categoryId !== undefined)) continue;
      try { checkAssignments(readPlan(raw.moneyPlan), group, patch[group], current[group]); }
      catch { conflict(group); }
    }
    // Another device may have linked an existing row without changing the cash arrays.
    // Statement operations validate their own paired reversals above.
    if (!posting && (patch.incomes || patch.expenses) && raw.accountBook) {
      const { linked } = readBook(raw.accountBook);
      // Ordinary edits can preserve or clear a reviewed exclusion. Creating
      // one on a posted statement requires the two-sided review transaction.
      const exclusions = new Set();
      for (const group of ["incomes", "expenses"]) {
        for (const row of current[group]) {
          if (row?.cashTreatment === "transfer") {
            const key = cashKey(group, row.id);
            if (linked.has(key)) exclusions.add(key);
          }
        }
      }
      const before = availableCash(current, exclusions);
      const after = availableCash({ ...current, ...patch }, exclusions);
      for (const event of linked.values()) {
        if (patch[event.group] && matchesSource(event, before) && !matchesSource(event, after)) conflict(event.group);
      }
    }
    if (!settling && patch.assets && raw.accountBook?.events?.some?.(event => event?.kind === "trade")) {
      checkTradeLinks(patch.assets, readBook(raw.accountBook));
    }
    if (importing || reviewing) checkImportCapacity(ref.path ?? ref, raw, patch);
    transaction.update(ref, { ...patch, updatedAt: serverTimestamp() });
  });
}
