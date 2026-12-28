import { availableCash, cashKey, readBook } from "../accounts/book";
import { loanMatches } from "../wealth/loanExpenseReview";

const normalize = value => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// Only offer unambiguous pairs. A cash transfer cannot remain a source for
// an account posting, category assignment or matched loan payment.
export function statementPairs(profile) {
  const { linked } = readBook(profile.accountBook);
  const matched = loanMatches(profile);
  const sources = availableCash(profile);
  const groups = new Map();
  for (const group of ["expenses", "incomes"]) {
    for (const row of profile[group]) {
      if (!row.statement?.batchId || !normalize(row.statement.account) || row.categoryId != null ||
          row.incomeType || row.linkedAssetId != null || row.month !== row.date?.slice?.(0, 7)) continue;
      const key = cashKey(group, row.id);
      const source = sources.get(key);
      if (!source || source.refund || source.currency !== "INR" || linked.has(key) || matched.has(key)) continue;
      const identity = source.date + "/" + Math.abs(source.value);
      if (!groups.has(identity)) groups.set(identity, { expenses: [], incomes: [] });
      groups.get(identity)[group].push(row);
    }
  }
  const pairs = new Map();
  for (const { expenses, incomes } of groups.values()) {
    if (expenses.length !== 1 || incomes.length !== 1) continue;
    const debit = expenses[0];
    const credit = incomes[0];
    const from = debit.statement;
    const to = credit.statement;
    if (from.batchId === to.batchId || normalize(from.account) === normalize(to.account)) continue;
    const ref = normalize(from.reference);
    if (ref && normalize(to.reference) && ref !== normalize(to.reference)) continue;
    const pair = { debit, credit };
    pairs.set(debit, pair);
    pairs.set(credit, pair);
  }
  return pairs;
}

export function statementPairPatch(profile, { debit, credit }) {
  if (!credit || statementPairs(profile).get(debit)?.credit !== credit) {
    throw Object.assign(Error("Review the latest statement entries."), { code: "plan-stale" });
  }
  const mark = row => ({ ...row, cashTreatment: "transfer" });
  return {
    expenses: profile.expenses.map(row => row === debit ? mark(row) : row),
    incomes: profile.incomes.map(row => row === credit ? mark(row) : row),
  };
}
