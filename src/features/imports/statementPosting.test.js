import { assignmentPatch } from "../../services/database/moneyPlan";
import { changePlan, emptyPlan } from "../money/plan";
import { cashKey, bookPatch, readBook } from "../accounts/book";
import { reviewStatement, statementBatch } from "./statement";
import { checkStatementPatch, activeStatementLinks } from "./statementPosting";
import { importPatch } from "./patch";

const bank = { kind: "open", date: "2024-01-01", currency: "INR", value: 10000, type: "Savings",
  id: "one", name: "Salary", group: "Sample" };
const before = { incomes: [], expenses: [], accountBook: { version: 1, events: [
  bank, { ...bank, id: "two", name: "Other" },
] } };
const rows = [{ name: "Deposit", date: "2024-01-02", minor: 1010, reference: "D", line: 2 },
  { name: "Lunch", date: "2024-01-03", minor: -505, reference: "L", line: 3 }];
const batch = { ...statementBatch(reviewStatement(rows, [], [], bank.name), bank.name, "batch"),
  batchId: "batch", accountId: bank.id, reviewedBook: before.accountBook };
const imported = importPatch(before, batch);
const undo = { undoStatement: "batch", reviewedBook: imported.accountBook };

test("posted statement links survive nickname changes and distinguish accounts at one bank", () => {
  checkStatementPatch(before, imported);
  const edit = bookPatch(imported, { kind: "edit", id: "rename", account: bank.id, date: "2024-01-04",
    name: "Changed", type: bank.type, group: bank.group });
  const { accounts, linked } = readBook(edit.accountBook);
  expect(accounts.get("one").balance).toBe(10505);
  expect(accounts.get("two").balance).toBe(10000);
  const duplicates = a => reviewStatement(rows, imported.incomes, imported.expenses, a.name, a, linked)
    .map(row => row.duplicate);
  expect(duplicates(accounts.get("one"))).toEqual([true, true]);
  expect(duplicates(accounts.get("two"))).toEqual([false, false]);
  const withoutRefs = rows.map(row => ({ ...row, reference: "" }));
  for (const account of accounts.values()) {
    const result = reviewStatement(withoutRefs, imported.incomes, imported.expenses, account.name, account, linked);
    expect(result.map(row => row.duplicate)).toEqual(account.id === "one" ? [true, true] : [false, false]);
  }
  expect(activeStatementLinks(imported, "batch")).toHaveLength(2);
});

test("categorization and rename survive reload without breaking statement reversal", () => {
  const moneyPlan = changePlan(emptyPlan, { type: "create", id: "food", name: "Dining", kind: "expense" });
  const [entry] = imported.expenses;
  const patch = assignmentPatch({ ...imported, moneyPlan },
    [{ key: cashKey("expenses", entry.id), categoryId: "food" }]);
  const saved = JSON.parse(JSON.stringify({ ...imported, ...patch,
    moneyPlan: changePlan(moneyPlan, { type: "rename", id: "food", name: "Lunch" }) }));
  expect(saved.expenses[0]).toEqual({ ...entry, categoryId: "food" });
  expect(activeStatementLinks(saved, "batch")).toHaveLength(2);
  expect(() => importPatch(saved, undo)).toThrow(/Review/);
  const reversed = importPatch(saved, { ...undo, reviewedBook: saved.accountBook });
  checkStatementPatch(saved, reversed);
  expect(reversed.expenses).toEqual([]);
  expect(readBook(reversed.accountBook).accounts.get("one").balance).toBe(10000);
});

test("undo compensates only active links and keeps later transactions", () => {
  const later = { ...imported, expenses: [...imported.expenses, { id: "independent", amount: 2 }] };
  const patch = importPatch(later, undo);
  checkStatementPatch(later, patch);
  expect(readBook(patch.accountBook).accounts.get("one").balance).toBe(10000);
  expect(patch.expenses).toEqual([{ id: "independent", amount: 2 }]);
  expect(activeStatementLinks(patch, "batch")).toEqual([]);
  expect(() => checkStatementPatch(later, { ...patch, expenses: [] })).toThrow();
});

test("reject stale review, duplicate row IDs, tampered ledger and closed destinations", () => {
  expect(() => importPatch(imported, batch)).toThrow();
  expect(() => importPatch(before, { ...batch, incomeEntries: [...batch.incomeEntries, ...batch.incomeEntries] })).toThrow();
  expect(() => checkStatementPatch(before, { ...imported, expenses: [] })).toThrow();
  const closed = bookPatch(before, { id: "closed", kind: "archive", date: bank.date, account: bank.id });
  expect(() => importPatch({ ...before, ...closed }, { ...batch, reviewedBook: closed.accountBook })).toThrow();
  expect(() => importPatch(before, { ...batch, incomeEntries: [{ ...batch.incomeEntries[0], date: "2023-01-01" }] })).toThrow();
});
