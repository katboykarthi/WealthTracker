import { portfolioBatchPatch } from "./portfolioBatch";
import { linkStatementPatch } from "./statementLinks";
import { statementPatch } from "./statementPosting";
import { undoHoldingsPatch } from "./holdingUndo";

// Prepare replacements without changing the visible records before acknowledgement.
export function importPatch(state, batch) {
  if (batch.portfolioBatch) return portfolioBatchPatch(state, batch.portfolioBatch);
  if (Object.hasOwn(batch, "undoHoldings")) return undoHoldingsPatch(state, batch);
  if (batch.linkStatement) return linkStatementPatch(state, batch);
  if (batch.accountId || batch.undoStatement) return statementPatch(state, batch);
  const { assets, incomes, expenses } = state;
  if (batch.changes instanceof Map) {
    const { changes, additions } = batch;
    if (!changes.size && !additions.length) throw Error("Empty import");
    const known = new Set(assets);
    for (const existing of changes.keys()) {
      if (!known.has(existing)) throw Error("Holding is no longer available");
    }
    const patch = { assets: [...assets.filter(row => !batch.undoTrades || changes.get(row) !== null)
      .map(row => changes.get(row) ?? row), ...additions] };
    if (batch.undoTrades) {
      if (assets !== batch.reviewedAssets || state.goals !== batch.reviewedGoals) throw Error("Review this import again.");
      patch.goals = state.goals;
    }
    if (batch.accountBook) {
      if (batch.reviewedBook !== state.accountBook) throw Object.assign(Error("Account changed"), { code: "book-stale" });
      patch.accountBook = batch.accountBook;
    }
    return patch;
  }
  const { incomeEntries, expenseEntries } = batch;
  if (!incomeEntries.length && !expenseEntries.length) throw Error("Empty import");
  const patch = {};
  if (incomeEntries.length) patch.incomes = [...incomes, ...incomeEntries];
  if (expenseEntries.length) patch.expenses = [...expenses, ...expenseEntries];
  return patch;
}
