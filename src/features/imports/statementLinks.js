import { availableCash, matchesSource, readBook } from "../accounts/book";
import { equal } from "../../services/database/equal";
import { localDay } from "../wealth/calendar";

export function canReceive(account) {
  return account && !account.archived && account.currency === "INR" &&
    ["Savings", "Current"].includes(account.type);
}

function check(condition) {
  if (!condition) throw Object.assign(Error("Check the statement, account and selected links again."), { code: "book-invalid" });
}

const groups = ["incomes", "expenses"];
const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

// Keep the source group and ID type intact, even when older imports used numeric IDs.
export function statementLinks(state, batchId, accountId, reverse, today = localDay()) {
  const { accounts, linked } = readBook(state.accountBook);
  const account = accounts.get(accountId);
  if (!canReceive(account)) return [];
  const sources = availableCash(state, linked);
  const signatures = new Map();
  const rows = [];
  for (const group of groups) {
    for (const row of state[group]) {
      const key = JSON.stringify([group, row.id]);
      const source = sources.get(key);
      const prior = linked.get(key);
      const belongs = row.statement?.batchId === batchId;
      if (!belongs && prior?.account !== accountId) continue;
      const signature = source && JSON.stringify([source.date, source.value, normalize(row.statement?.reference || row.name)]);
      if (signature) signatures.set(signature, (signatures.get(signature) || 0) + 1);
      if (!belongs) continue;
      let error = "";
      if (!source || source.currency !== "INR") error = "Check ID, date, amount, currency or transfer status.";
      else if (source.date < account.date || source.date > today) error = "Outside account dates.";
      else if (reverse && !prior) error = "No active link.";
      else if (prior && prior.account !== accountId) error = "Linked to another account.";
      else if (prior && !matchesSource(prior, sources)) error = "Record changed. Review the original posting in Accounts.";
      else if (prior && !reverse) error = "Already linked.";
      rows.push({ key, source, prior, signature, line: rows.length + 1, name: row.name,
        reference: row.statement.reference, error });
    }
  }
  return rows.map(row => {
    const openingDay = !reverse && row.source?.date === account.date;
    const repeated = !reverse && signatures.get(row.signature) > 1;
    return { ...row, openingDay, repeated, duplicate: openingDay || repeated };
  });
}

function linkEvents(state, { batchId, accountId, reverse, keys, operationId }) {
  check(typeof batchId === "string" && batchId && typeof reverse === "boolean" &&
    Array.isArray(keys) && keys.length && keys.length === new Set(keys).size &&
    typeof operationId === "string" && /^[a-zA-Z0-9-]{1,48}$/.test(operationId));
  const date = localDay();
  const rows = new Map(statementLinks(state, batchId, accountId, reverse, date).map(row => [row.key, row]));
  return keys.map((key, index) => {
    const row = rows.get(key);
    check(row && !row.error);
    const id = "links-" + operationId + "_" + index;
    return reverse ? { id, kind: "undo", original: row.prior.id, date }
      : { id, kind: "link", account: accountId, ...row.source };
  });
}

export function linkStatementPatch(state, batch) {
  if (batch.reviewedBook !== state.accountBook || batch.reviewedIncomes !== state.incomes ||
      batch.reviewedExpenses !== state.expenses) throw Object.assign(Error("Review again."), { code: "book-stale" });
  const events = linkEvents(state, batch.linkStatement);
  const accountBook = { ...state.accountBook, events: [...state.accountBook.events, ...events] };
  readBook(accountBook);
  return { accountBook, incomes: state.incomes, expenses: state.expenses };
}

// Rebuild the entire append against the transaction snapshot. A batch can target
// only one saved statement and account and must leave both cash lists untouched.
export function checkLinkPatch(before, after) {
  check(groups.every(group => equal(before[group], after[group])));
  const existing = before.accountBook.events;
  const added = after.accountBook.events.slice(existing.length);
  const first = added[0];
  const operationId = first.id.match(/^links-([a-zA-Z0-9-]+)_0$/)?.[1];
  const reverse = first.kind === "undo";
  const events = new Map(existing.map(event => [event.id, event]));
  const links = reverse ? added.map(event => events.get(event.original)) : added;
  const link = links[0];
  check(link && links.every(item => item?.kind === "link"));
  const batchId = before[link.group]?.find(row => row.id === link.sourceId)?.statement?.batchId;
  const expected = linkEvents(before, { batchId, accountId: link.account, reverse, operationId, keys: links.map(item => item.key) });
  check(equal(after.accountBook.events, [...existing, ...expected]));
  readBook(after.accountBook);
}
