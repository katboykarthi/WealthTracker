import { reviewAccountMapping, transferFromReview } from "./mapping";
import { reviewStatement, statementBatch } from "../imports/statement";
import { parseStatementCsv } from "../../services/hdfcImportService";

const account = { id: "a", name: "Everyday", from: "2024-01-01", through: "2024-02-29",
  currency: "INR", scale: 2, openingMinor: 0, closingMinor: 0 };
const row = { id: 7, date: "2024-02-29", amount: "3.50", currency: "INR", statement: { account: "Everyday" } };
const choose = (source, group = "incomes", accountId = "a") => ({ group, row: source, accountId });
const profile = { incomes: [row], expenses: [] };

test("review uses the full typed source key and explicit decisions even with identical names", () => {
  const refund = { ...row, id: "7", amount: "0.10", cashTreatment: "refund", currency: " inr " };
  const data = { incomes: [row, refund], expenses: [row] };
  const accounts = [account, { ...account, id: "b", closingMinor: 10 }];
  const choices = [choose(row), choose(refund, "incomes", "b"), choose(row, "expenses")];
  const plan = reviewAccountMapping(data, accounts, choices);
  expect(plan.ready).toBe(true);
  expect(plan.entries.map(entry => [entry.accountId, entry.kind, entry.amountMinor])).toEqual([
    ["a", "income", 350], ["b", "refund", 10], ["a", "expense", -350],
  ]);
  expect(new Set(plan.entries.map(entry => entry.id)).size).toBe(3);
  expect(reviewAccountMapping(data, accounts, choices.slice().reverse())).toEqual(plan);
  expect(reviewAccountMapping(data, accounts, [])).toMatchObject({
    ready: false, entries: [], issues: Array(3).fill({ reason: "unmapped" }),
  });
});

test("duplicate, changed and disappeared records stay unresolved even at a zero difference", () => {
  const changed = { ...row, statement: { account: "Another nickname" } };
  const missing = { ...row, id: null };
  const data = { incomes: [row, { ...row, currency: " inr " }, missing], expenses: [changed] };
  const plan = reviewAccountMapping(data, [account], [
    choose(row), choose(row, "expenses"), choose({ ...row, id: 8 }),
  ]);
  expect(plan.report.reconciled).toBe(true);
  expect(plan.ready).toBe(false);
  expect(plan.issues.map(issue => issue.reason)).toEqual([
    "duplicate-id", "duplicate-id", "missing-id", "source-changed", "source-missing",
  ]);
  expect(reviewAccountMapping(profile, [account], [choose(row), choose(row)]).issues[0].reason)
    .toBe("multiple-decisions");
  expect(reviewAccountMapping(profile, [account], [choose(row, "incomes", "b")]).issues[0].reason)
    .toBe("unknown-account");
});

test.each([
  [{ currency: undefined }, "unsupported-unit"], [{ currency: "USD" }, "unsupported-unit"],
  [{ date: "2024-02-30" }, "check-date"], [{ date: "2024-03-01" }, "check-date"],
  [{ month: "2024-01" }, "check-date"], [{ date: "2024-02-01T00:00:00Z" }, "check-date"],
  [{ amount: "0.001" }, "check-amount"], [{ amount: 0 }, "check-amount"],
  [{ amount: -2 }, "check-amount"], [{ amount: [3] }, "check-amount"],
  [{ cashTreatment: "expense" }, "check-treatment"], [{ cashTreatment: "transfer" }, "missing-pair"],
])("quarantines %j as %s", (override, reason) => {
  const source = { ...row, ...override };
  expect(reviewAccountMapping({ ...profile, incomes: [source] }, [account], [choose(source)]))
    .toMatchObject({ ready: false, entries: [], issues: [{ reason }] });
});

test("rejects invalid account IDs and refuses unsupported scales or partial reads", () => {
  expect(() => reviewAccountMapping({}, [], [])).toThrow("hydrated");
  for (const accounts of [[account, account], [{ ...account, id: "a/b" }], [{ ...account, id: 1 }]]) {
    expect(() => reviewAccountMapping(profile, accounts, [])).toThrow("identity");
  }
  expect(reviewAccountMapping(profile, [{ ...account, scale: 0 }], [choose(row)]))
    .toMatchObject({ ready: false, issues: [{ reason: "unsupported-unit" }] });
  expect(reviewAccountMapping({ incomes: [], expenses: [] }, [{ ...account, currency: "USD" }], []))
    .toMatchObject({ ready: false, unsupportedAccounts: ["a"] });
  expect(reviewAccountMapping(profile, [account], [{ ...choose(row), transferId: "pair" }]))
    .toMatchObject({ ready: false, issues: [{ reason: "check-treatment" }] });
});

test("only a reconciled statement pair can form a request with the reviewed revisions", () => {
  const csv = "Date,Narration,Amount,Ref No\n31/01/24,Debit,-3.50,A\n01/02/24,Credit,3.50,B";
  const selected = reviewStatement(parseStatementCsv(csv), [], [], "Everyday");
  const batch = statementBatch(selected, "Everyday", "file", "2024-03-01T00:00:00Z");
  const debit = { ...batch.expenseEntries[0], cashTreatment: "transfer" };
  const credit = { ...batch.incomeEntries[0], cashTreatment: "transfer" };
  const data = { incomes: [credit], expenses: [debit] };
  const choices = [{ ...choose(debit, "expenses"), transferId: "pair" },
    { ...choose(credit, "incomes", "b"), transferId: "pair" }];
  const accounts = [{ ...account, closingMinor: -350 }, { ...account, id: "b", closingMinor: 350 }];
  const revisions = new Map([["b", 5], ["a", 9]]);
  const plan = reviewAccountMapping(data, accounts, choices);
  expect(transferFromReview(plan, "pair", revisions)).toEqual({
    from: "a", to: "b", currency: "INR", scale: 2, amountMinor: 350, fromRevision: 9, toRevision: 5,
    debitDate: "2024-01-31", creditDate: "2024-02-01", reversalOf: null,
  });
  expect(() => transferFromReview(plan, "unknown", revisions)).toThrow("pair");
  expect(() => transferFromReview(plan, "pair", new Map())).toThrow("revision");
  for (const unresolved of [
    reviewAccountMapping(data, accounts, choices.slice(1)),
    reviewAccountMapping(data, [account, accounts[1]], choices),
    reviewAccountMapping(data, accounts, choices.map(c => ({ ...c, transferId: "r-pair" }))),
    reviewAccountMapping(data, accounts, [choices[0], { ...choices[1], transferId: "other" }]),
    reviewAccountMapping(data, [account], [choices[0], { ...choices[1], accountId: "a" }]),
  ]) expect(() => transferFromReview(unresolved, "pair", revisions)).toThrow("Unresolved");
  expect(batch.expenseEntries[0].cashTreatment).toBeUndefined();
});
