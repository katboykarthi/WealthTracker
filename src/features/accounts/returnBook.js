import { readBook } from "./book";

function requireMatch(condition) {
  if (!condition) throw Object.assign(Error("Reconcile ledger activity before returning"), { code: "ledger-conflict" });
}

// Only the original book can supply the account identities. Never invent
// accounts, replace existing events or combine two different posting days.
export function returnBook(book, { history, independent }) {
  if (!independent.length) {
    requireMatch(history.every(row => row.openingMinor === row.balanceMinor));
    return book;
  }
  const before = readBook(book).accounts;
  const events = independent.map(({ id, event }) => {
    const { from, to, amountMinor, debitDate, creditDate, reversalOf } = event;
    if (reversalOf !== null) {
      requireMatch(debitDate === creditDate);
      return { id, kind: "undo", original: reversalOf, date: debitDate };
    }
    return { id, kind: "transfer", account: from, to, date: debitDate,
      ...(creditDate === debitDate ? {} : { creditDate }),
      value: amountMinor, received: amountMinor, note: "Recovered ledger transfer" };
  });
  requireMatch(book && before.size === history.length);
  const updated = { version: 1, events: [...book.events, ...events] };
  const after = readBook(updated).accounts;
  for (const row of history) {
    const prior = before.get(row.id);
    requireMatch(prior && prior.currency === row.currency && prior.date === row.openedOn &&
      prior.balance === row.openingMinor && after.get(row.id).balance === row.balanceMinor);
  }
  return updated;
}
