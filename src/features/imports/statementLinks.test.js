import { readBook } from "../accounts/book";
import { importPatch } from "./patch";
import { statementLinks } from "./statementLinks";
import { checkStatementPatch } from "./statementPosting";

const bank = { kind: "open", date: "2024-01-01", currency: "INR", value: 10000, type: "Savings",
  id: "one", name: "Salary", group: "Sample" };
const statement = { batchId: "old", account: "Everyday" };
const credit = { id: 1, amount: 10.12, currency: "INR", date: "2024-01-01", name: "Credit", statement };
const debit = { ...credit, amount: 2.05, date: "2024-02-01", name: "Debit" };
const state = { accountBook: { version: 1, events: [bank, { ...bank, id: "two", name: "Second" }] },
  incomes: [credit], expenses: [debit] };
const review = (data, reverse = false, account = "one") => statementLinks(data, "old", account, reverse);
const request = (data, reverse = false, keys = review(data, reverse).map(row => row.key)) => ({
  reviewedBook: data.accountBook, reviewedIncomes: data.incomes, reviewedExpenses: data.expenses,
  linkStatement: { batchId: "old", accountId: "one", reverse, keys, operationId: reverse ? "remove" : "add" },
});

test("post an older batch once, reverse only links and allow a deliberate relink", () => {
  expect(review(state)[0].openingDay).toBe(true);
  const posted = importPatch(state, request(state));
  checkStatementPatch(state, posted);
  expect(posted.incomes).toBe(state.incomes);
  expect(posted.expenses).toBe(state.expenses);
  const ledger = readBook(posted.accountBook);
  expect(ledger.accounts.get("one").balance).toBe(10807);
  expect(ledger.accounts.get("two").balance).toBe(10000);
  expect(review(posted).every(row => row.error)).toBe(true);
  expect(review(posted, true, "two").every(row => row.error)).toBe(true);
  expect(() => importPatch(posted, request(posted))).toThrow();
  const reversed = importPatch(posted, request(posted, true));
  checkStatementPatch(posted, reversed);
  expect(readBook(reversed.accountBook).accounts.get("one").balance).toBe(10000);
  expect(reversed.incomes).toBe(state.incomes);
  const again = request(reversed);
  again.linkStatement.operationId = "again";
  const relinked = importPatch(reversed, again);
  checkStatementPatch(reversed, relinked);
  const removed = importPatch(relinked, { undoStatement: "old", reviewedBook: relinked.accountBook });
  checkStatementPatch(relinked, removed);
  expect(removed.incomes).toEqual([]);
  expect(readBook(removed.accountBook).accounts.get("one").balance).toBe(10000);
});

test("typed IDs, repeated movements and selective posting", () => {
  const data = { ...state, incomes: [credit, { ...credit, id: "1" }] };
  const rows = review(data);
  expect(rows.map(row => row.repeated)).toEqual([true, true, false]);
  const patch = importPatch(data, request(data, false, [rows[1].key]));
  checkStatementPatch(data, patch);
  expect(patch.accountBook.events.at(-1).sourceId).toBe("1");
  expect(review(patch)[0].error).toBe("");
  expect(review(patch)[1].error).toMatch(/linked/);
  expect(() => importPatch(data, request(data, false, [rows[0].key, rows[0].key]))).toThrow();
});

test("unavailable sources, account dates, stale snapshots and cross-batch keys fail closed", () => {
  const data = { ...state, incomes: [credit, credit, { ...credit, id: 2, cashTreatment: "transfer" },
    { ...credit, id: 3, date: "2023-12-31" }, { ...credit, id: 4, date: "2099-01-01" },
    { ...credit, id: 5, currency: "USD" }, { ...credit, id: 6, statement: { batchId: "other" } }] };
  expect(review(data).filter(row => row.error)).toHaveLength(6);
  expect(() => importPatch(data, request(data, false, [JSON.stringify(["incomes", 6])]))).toThrow();
  expect(() => importPatch({ ...state, incomes: [] }, request(state))).toThrow(/Review/);
  expect(() => importPatch(state, { ...request(state), reviewedBook: {} })).toThrow(/Review/);
  const closed = { ...state, accountBook: { version: 1, events: [...state.accountBook.events,
    { kind: "archive", account: "one", id: "archived", date: "2024-01-10" }] } };
  expect(review(closed)).toEqual([]);
  expect(() => importPatch(closed, request(closed, false, [review(state)[0].key]))).toThrow();
});

test("transaction rejects edited cash, mixed accounts, forged values and altered reversals", () => {
  const posted = importPatch(state, request(state));
  const mutate = (data, change) => ({ ...data, accountBook: { version: 1,
    events: [...data.accountBook.events.slice(0, -1), { ...data.accountBook.events.at(-1), ...change }] } });
  expect(() => checkStatementPatch(state, { ...posted, incomes: [] })).toThrow();
  expect(() => checkStatementPatch(state, mutate(posted, { value: -500 }))).toThrow();
  expect(() => checkStatementPatch(state, mutate(posted, { account: "two" }))).toThrow();
  const reversed = importPatch(posted, request(posted, true));
  expect(() => checkStatementPatch(posted, mutate(reversed, { date: "2024-05-02" }))).toThrow();
  const changed = { ...posted, incomes: [{ ...credit, amount: 22 }] };
  expect(review(changed, true)[0].error).toMatch(/changed/);
});
