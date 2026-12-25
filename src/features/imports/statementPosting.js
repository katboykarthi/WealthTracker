import { availableCash, readBook } from "../accounts/book";
import { equal } from "../../services/database/equal";
import { canReceive, checkLinkPatch } from "./statementLinks";
import { localDay } from "../wealth/calendar";

const groups = ["incomes", "expenses"];
const key = (group, id) => JSON.stringify([group, id]);
function check(condition, message = "Check the selected statement and account.") {
  if (!condition) throw Object.assign(Error(message), { code: "book-invalid" });
}

export { canReceive };

export function activeStatementLinks(state, batchId) {
  const { linked } = readBook(state.accountBook);
  return groups.flatMap(group => state[group].filter(row => row.statement?.batchId === batchId)
    .map(row => linked.get(key(group, row.id))).filter(Boolean));
}

// Recreate the only allowed postings from the exact cash delta. The
// transaction also calls this against the server snapshot before saving.
function postingEvents(before, after, accountId, batchId, date) {
  const book = readBook(before.accountBook);
  const account = book.accounts.get(accountId);
  check(canReceive(account));
  const sources = availableCash(after);
  const events = [];
  for (const group of groups) {
    check(equal(before[group], after[group].slice(0, before[group].length)));
    for (const row of after[group].slice(before[group].length)) {
      const source = sources.get(key(group, row.id));
      check(source && source.currency === "INR" && source.date >= account.date && source.date <= date,
        "Choose transactions from the opening date through today.");
      check(row.statement?.batchId === batchId && row.id.startsWith(batchId + "/") &&
        !book.linked.has(source.key));
      events.push({ ...source, account: accountId, kind: "link", id: "stmt-" + row.id.replace("/", "-") });
    }
  }
  check(events.length);
  return events;
}

function undoEvents(before, batchId, date) {
  const links = activeStatementLinks(before, batchId);
  check(links.length);
  return links.map(link => ({ kind: "undo", id: "undo-" + link.id, date, original: link.id }));
}

function remaining(before, batchId) {
  return Object.fromEntries(groups.map(group => [group,
    before[group].filter(row => row.statement?.batchId !== batchId)]));
}

export function statementPatch(state, batch) {
  if (batch.reviewedBook !== state.accountBook) throw Object.assign(Error("Review the account again."), { code: "book-stale" });
  const date = localDay();
  const undo = batch.undoStatement;
  const patch = undo ? remaining(state, undo) : {
    incomes: [...state.incomes, ...batch.incomeEntries],
    expenses: [...state.expenses, ...batch.expenseEntries],
  };
  const events = undo ? undoEvents(state, undo, date)
    : postingEvents(state, patch, batch.accountId, batch.batchId, date);
  patch.accountBook = { ...state.accountBook, events: [...state.accountBook.events, ...events] };
  readBook(patch.accountBook);
  return patch;
}

export function checkStatementPatch(before, after) {
  const start = before.accountBook.events.length;
  const first = after.accountBook.events[start];
  check(first && Object.keys(after).sort().join() === "accountBook,expenses,incomes");
  if (first.id?.startsWith("links-")) return checkLinkPatch(before, after);
  let expected;
  if (first.kind === "link") {
    const batchId = first.sourceId.split("/")[0];
    expected = postingEvents(before, after, first.account, batchId, localDay());
  } else {
    const original = before.accountBook.events.find(event => event.id === first.original);
    check(original?.kind === "link");
    const batchId = before[original.group].find(row => row.id === original.sourceId)?.statement?.batchId;
    check(batchId && first.date === localDay());
    const rows = remaining(before, batchId);
    check(groups.every(group => equal(rows[group], after[group])));
    expected = undoEvents(before, batchId, first.date);
  }
  check(equal(after.accountBook.events, [...before.accountBook.events, ...expected]));
  readBook(after.accountBook);
}
