import { readBook } from "./book";
import { equal } from "../../services/database/equal";

function requireMatch(condition) {
  if (!condition) throw Object.assign(Error("Reconcile ledger activity before returning"), { code: "ledger-conflict" });
}

export function recoveryEvent({ id, event }) {
  const { from, to, amountMinor, debitDate, creditDate, reversalOf } = event;
  if (reversalOf !== null) {
    requireMatch(debitDate === creditDate);
    return { id, kind: "undo", original: reversalOf, date: debitDate };
  }
  return { id, kind: "transfer", account: from, to, date: debitDate,
    ...(creditDate === debitDate ? {} : { creditDate }),
    value: amountMinor, received: amountMinor, note: "Recovered ledger transfer" };
}

export function verifyReturnAccounts(book, statements) {
  const before = readBook(book).accounts;
  requireMatch(book && before.size === statements.length);
  for (const row of statements) {
    const prior = before.get(row.id);
    requireMatch(prior && !prior.archived && prior.currency === "INR" && prior.date === row.openedOn &&
      prior.balance === row.openingMinor);
  }
}

// Independent accounts can replay in a different order. Verify each event
// against immutable ledger postings before using the session's commit order.
export function verifiedActivity(independent, journal) {
  const byId = new Map(independent.map(item => [item.id, item]));
  requireMatch(journal.length === independent.length);
  return journal.map(event => {
    const item = byId.get(event.id);
    requireMatch(item && equal(recoveryEvent(item), event));
    byId.delete(event.id);
    return item;
  });
}

export function returnBook(book, { history, independent }) {
  if (!independent.length) {
    requireMatch(history.every(row => row.openingMinor === row.balanceMinor));
    return book;
  }
  verifyReturnAccounts(book, history);
  const events = independent.map(recoveryEvent);
  const updated = { version: 1, events: [...book.events, ...events] };
  const after = readBook(updated).accounts;
  for (const row of history) {
    requireMatch(row.currency === "INR" && after.get(row.id).balance === row.balanceMinor);
  }
  return updated;
}
