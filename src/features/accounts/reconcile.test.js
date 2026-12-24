import { checkBalance, reconcileAccounts } from "./reconcile";
import { parseStatementCsv } from "../../services/hdfcImportService";
import { reviewStatement, statementBatch } from "../imports/statement";
import { cashTotals } from "../money/cashFlow";
import { buildMonthlyTrendData } from "../../utils/dateFilters";

const unit = { currency: "INR", scale: 2 };
const source = { ...unit, id: 7, name: "Everyday", from: "2024-01-01", through: "2024-01-31",
  openingMinor: 125000, closingMinor: 75000 };
const target = { ...unit, id: "7", name: "Everyday", from: "2024-02-01", through: "2024-02-29",
  openingMinor: -500, closingMinor: 49500 };
const debit = { ...unit, accountId: 7, id: 1, amountMinor: -50000, date: "2024-01-31",
  kind: "transfer", transferId: "shared" };
const credit = { ...debit, accountId: "7", amountMinor: 50000, date: "2024-02-01" };
const accounts = [source, target];

test("same-name accounts with typed IDs reconcile both sides of a cross-month transfer once", () => {
  const rows = [debit, credit, { ...debit }, { ...credit }];
  const result = reconcileAccounts(accounts, rows);
  expect(result).toMatchObject({ reconciled: true, unpaired: [], balances: [
    { id: 7, count: 1, credits: 0, debits: 50000, expected: 75000, difference: 0 },
    { id: "7", count: 1, credits: 50000, debits: 0, expected: 49500, difference: 0 },
  ] });
  expect(result.balances.reduce((n, row) => n + row.expected, 0)).toBe(source.openingMinor + target.openingMinor);
  expect(reconcileAccounts(accounts, rows.slice().reverse())).toEqual(result);
  expect(() => reconcileAccounts(accounts, [debit, { ...debit, amountMinor: -1 }])).toThrow("Changed event replay");
  expect(rows).toHaveLength(4);
});

test("an imported statement compares selected rows while the reporting view excludes a transfer", () => {
  const rows = parseStatementCsv("Date,Narration,Amount,Ref No\n" +
    "29/02/24,Transfer,500.00,A\n29/02/24,Lunch,-20.55,B\n29/02/24,Refund,0.55,C");
  const selected = reviewStatement(rows, [], [], "Everyday");
  const posted = selected.map(({ date, minor, line }, index) => ({
    ...unit, accountId: target.id, date, id: line, amountMinor: minor,
    kind: ["transfer", "expense", "refund"][index], ...(index === 0 ? { transferId: "shared" } : {}),
  }));
  const result = reconcileAccounts([source, { ...target, closingMinor: 47500 }], [debit, ...posted]);
  expect(result.reconciled).toBe(true);
  const { incomeEntries, expenseEntries } = statementBatch(selected, "Everyday", "demo");
  const classified = incomeEntries.map((row, index) => ({ ...row, cashTreatment: index ? "refund" : "transfer" }));
  expect(cashTotals(classified, expenseEntries)).toEqual({ income: 0, expense: 20, net: -20 });
  expect(buildMonthlyTrendData(classified, expenseEntries)).toEqual([
    { month: "Feb 2024", income: 0, expense: 20, net: -20 },
  ]);
  expect(incomeEntries[0].cashTreatment).toBeUndefined();
});

test.each([[0, 0, 0, 0, 0], [-1001, -1505, 150, 654, 0], [500, 600, 99, 0, 1], [10, 0, 0, 2, -8]])(
  "opening %i, closing %i, credits %i and debits %i preserve the difference sign",
  (start, end, incoming, outgoing, difference) => {
    expect(checkBalance(start, end, incoming, outgoing)).toEqual({
      expected: end - difference, difference, matches: difference === 0,
    });
  });

test.each([[null, 0, 0, 0], [0, 0, -1, 0], [0, 0, 0, -1], [0, 0, 0.1, 1],
  [Number.MAX_SAFE_INTEGER, 1, 1, 0], [-1, Number.MAX_SAFE_INTEGER, 0, 0]])(
  "invalid balances or unsafe totals fail closed", (...values) => expect(() => checkBalance(...values)).toThrow());

test("an exact balance alone cannot reconcile a missing transfer or an unexpected extra leg", () => {
  const missing = reconcileAccounts([source], [debit]);
  expect(missing.balances[0].matches).toBe(true);
  expect(missing).toMatchObject({ reconciled: false, unpaired: ["shared"] });
  const duplicate = reconcileAccounts(accounts, [debit, credit, { ...credit, id: 2 }]);
  expect(duplicate).toMatchObject({ reconciled: false, unpaired: ["shared"] });
  expect(duplicate.balances[1].difference).toBe(-50000);
});

test("no automatic balancing of unequal amounts, same-account transfers or foreign currency", () => {
  const variant = { ...credit, amountMinor: 49999 };
  const same = { ...debit, amountMinor: 50000, id: 2 };
  expect(reconcileAccounts(accounts, [debit, variant]).unpaired).toEqual(["shared"]);
  expect(reconcileAccounts(accounts, [debit, same]).unpaired).toEqual(["shared"]);
  const foreign = { currency: "USD", scale: 2 };
  expect(reconcileAccounts([source, { ...target, ...foreign }], [debit, { ...credit, ...foreign }]))
    .toMatchObject({ reconciled: false, unpaired: ["shared"] });
});

test.each([0, 2, 3])("integer reconciliation uses the supplied scale %i without conversion", scale => {
  const row = { ...source, currency: "XYZ", scale, openingMinor: 0, closingMinor: 1 };
  const posted = { accountId: row.id, id: "one", date: row.from, currency: "XYZ", scale, amountMinor: 1, kind: "income" };
  expect(reconcileAccounts([row], [posted]).reconciled).toBe(true);
});

test.each([{ id: "" }, { accountId: "absent" }, { amountMinor: 0 }, { currency: "USD" }, { scale: 3 },
  { date: "2024-01-32" }, { date: "2024-02-01" }, { kind: "income" }, { transferId: null }])(
  "rejects malformed posting %j", fields => {
    expect(() => reconcileAccounts(accounts, [{ ...debit, ...fields }])).toThrow();
  });

test("empty, ambiguous or inconsistent accounts cannot produce a successful reconciliation", () => {
  expect(reconcileAccounts([], []).reconciled).toBe(false);
  expect(() => reconcileAccounts([source, { ...source }], [])).toThrow("repeated account");
  expect(() => reconcileAccounts([source, { ...target, scale: 3 }], [])).toThrow("scale");
  expect(() => reconcileAccounts([{ ...target, through: "2024-02-30" }], [])).toThrow("period");
});
