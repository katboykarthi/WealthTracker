import { emptyBook, readBook } from "./book";
import { ledgerId } from "./identity";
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

// With explicit destinations, require one decision per ledger account. Never
// redirect an existing identity or guess from a display name or balance.
export function reviewDestinations(book, statements, choices) {
  requireMatch(Array.isArray(choices) && choices.length === statements.length);
  const byId = new Map(choices.map(choice => [choice.id, choice]));
  const existing = readBook(book).accounts;
  const destinations = statements.map(row => {
    const choice = byId.get(row.id);
    requireMatch(choice && ledgerId(choice.target));
    const { target, create } = choice;
    requireMatch(Object.keys(choice).length === (create ? 3 : 2));
    if (!create) return Object.freeze({ id: row.id, target });
    requireMatch(Object.keys(create).length === 3 && !existing.has(target));
    const opening = Object.freeze({ id: target, kind: "open", currency: "INR", value: row.openingMinor,
      date: row.openedOn, name: create.name, type: create.type, group: create.group });
    return Object.freeze({ id: row.id, target, opening });
  });
  verifyReturnAccounts(book, statements, destinations);
  return Object.freeze(destinations);
}

// Keep journal and ledger identifiers unchanged. Translate only the account
// references on the proposed book, including when checking a pending write.
export function proposedBook(book = emptyBook, events, destinations) {
  const targets = new Map(destinations?.map(row => [row.id, row.target]));
  const openings = destinations?.flatMap(row => row.opening ? [row.opening] : []) ?? [];
  const translated = events.map(event => !destinations || event.kind !== "transfer" ? event :
    { ...event, account: targets.get(event.account), to: targets.get(event.to) });
  return { version: 1, events: [...book.events, ...openings, ...translated] };
}

export function verifyReturnAccounts(book, statements, destinations) {
  const original = readBook(book).accounts;
  if (!destinations) requireMatch(book && original.size === statements.length);
  const before = destinations ? readBook(proposedBook(book, [], destinations)).accounts : original;
  const targets = new Map(destinations?.map(row => [row.id, row.target]));
  const ids = new Set(statements.map(row => row.id));
  if (destinations) requireMatch(destinations.length === statements.length &&
    new Set(targets.values()).size === statements.length);
  for (const row of statements) {
    const target = destinations ? targets.get(row.id) : row.id;
    requireMatch(target === row.id || (!original.has(row.id) && !ids.has(target)));
    const prior = before.get(target);
    requireMatch(prior && !prior.archived && prior.currency === "INR" && prior.date === row.openedOn &&
      prior.balance === row.openingMinor);
  }
  return targets;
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

export function returnBook(book, { history, independent }, destinations) {
  if (!independent.length) {
    requireMatch(history.every(row => row.openingMinor === row.balanceMinor));
    return book;
  }
  const targets = verifyReturnAccounts(book, history, destinations);
  const events = independent.map(recoveryEvent);
  const updated = proposedBook(book, events, destinations);
  const after = readBook(updated).accounts;
  for (const row of history) {
    requireMatch(row.currency === "INR" && after.get(targets.get(row.id) ?? row.id).balance === row.balanceMinor);
  }
  return updated;
}
