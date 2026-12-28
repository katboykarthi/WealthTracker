import { availableCash, cashKey, matchesSource, readBook } from "../accounts/book";
import { loanMatches } from "../wealth/loanExpenseReview";

const normalize = value => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// Use whole UTC days so the review window is independent of daylight saving.
const maxCreditDelay = 3;

function compatible(row, other, delayed) {
  const a = row.statement;
  const b = other.statement;
  if (a.batchId === b.batchId || normalize(a.account) === normalize(b.account)) return false;
  const ref = normalize(a.reference);
  const otherRef = normalize(b.reference);
  if (!ref || !otherRef) return !delayed;
  return ref === otherRef;
}

export function statementPairs(profile) {
  const { linked, accounts } = readBook(profile.accountBook);
  const postings = new Map();
  const matched = loanMatches(profile);
  const sources = availableCash(profile);
  const groups = { expenses: new Map(), incomes: new Map() };
  const eligible = [];
  for (const group of ["expenses", "incomes"]) {
    for (const row of profile[group]) {
      if (!row.statement?.batchId || !normalize(row.statement.account) || row.categoryId != null ||
          row.incomeType || row.linkedAssetId != null || row.month !== row.date?.slice?.(0, 7)) continue;
      const key = cashKey(group, row.id);
      const source = sources.get(key);
      if (!source || source.refund || source.currency !== "INR" || matched.has(key)) continue;
      const link = linked.get(key);
      if (link) {
        if (!matchesSource(link, sources)) continue;
        postings.set(row, link);
      }
      const day = Date.parse(source.date) / 86400000;
      const amount = Math.abs(source.value);
      const identity = day + "/" + amount;
      if (!groups[group].has(identity)) groups[group].set(identity, []);
      groups[group].get(identity).push(row);
      eligible.push({ row, group, day, amount });
    }
  }
  const pairs = new Map();
  for (const { row, group, day, amount } of eligible) {
    const outgoing = group === "expenses";
    const opposite = outgoing ? groups.incomes : groups.expenses;
    // Materialize alternatives only for the inspected entry, even if many
    // transactions share an amount. Never rank ties by statement order.
    function* choices() {
      for (let delay = 0; delay <= maxCreditDelay; delay++) {
        const date = outgoing ? day + delay : day - delay;
        for (const other of opposite.get(date + "/" + amount) ?? []) {
          if (!compatible(row, other, delay > 0)) continue;
          const debit = outgoing ? row : other;
          const credit = outgoing ? other : row;
          const from = postings.get(debit);
          const to = postings.get(credit);
          if (!from && !to) yield { debit, credit };
          else if (from && to && from.account !== to.account) {
            yield { debit, credit, from, to, fromName: accounts.get(from.account).name, toName: accounts.get(to.account).name };
          }
        }
      }
    }
    if (!choices().next().done) pairs.set(row, choices);
  }
  return pairs;
}

export function statementPairPatch(profile, { debit, credit, from, to }) {
  const choices = statementPairs(profile).get(debit);
  if (!choices || !Array.from(choices()).some(pair => pair.debit === debit && pair.credit === credit &&
      pair.from === from && pair.to === to)) {
    throw Object.assign(Error("Review the latest statement entries."), { code: "plan-stale" });
  }
  const mark = row => ({ ...row, cashTreatment: "transfer" });
  return {
    expenses: profile.expenses.map(row => row === debit ? mark(row) : row),
    incomes: profile.incomes.map(row => row === credit ? mark(row) : row),
  };
}
