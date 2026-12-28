import { cashKey, paymentLink } from "../accounts/book";
import { cashTotals } from "./cashFlow";
import { statementPairs, statementPairPatch } from "./statementPairs";

const date = "2026-01-02";
const leg = account => ({ id: account + "/1", amount: "12.34", name: "Move", currency: "INR", date,
  month: "2026-01", statement: { account, batchId: account, occurrence: 1, reference: "abc" } });
const debit = leg("Daily");
const credit = { ...leg("Reserve"), amount: 12.34 };
const profile = { expenses: [debit], incomes: [credit] };

test("reviews either side and only changes the two reporting treatments", () => {
  const unrelated = { id: 5, amount: 7 };
  const state = { ...profile, expenses: [unrelated, debit] };
  const pairs = statementPairs(state);
  expect(pairs.get(credit)).toBe(pairs.get(debit));
  const patch = statementPairPatch(state, pairs.get(credit));
  expect(patch).toEqual({ expenses: [unrelated, { ...debit, cashTreatment: "transfer" }],
    incomes: [{ ...credit, cashTreatment: "transfer" }] });
  expect(cashTotals(patch.incomes, patch.expenses)).toEqual({ income: 0, expense: 7, net: -7 });
  expect(statementPairs(patch).size).toBe(0);
  expect(debit.cashTreatment).toBeUndefined();
  expect(credit.cashTreatment).toBeUndefined();
});

test("requires unique opposite legs, distinct accounts, compatible references and exact INR amounts", () => {
  const statement = credit.statement;
  for (const change of [{ amount: 12.35 }, { currency: "USD" }, { date: "2026-01-03" },
    { month: "2026-02" }, { statement: undefined }, { statement: { ...statement, account: " DAILY " } },
    { statement: { ...statement, reference: "different" } }, { statement: { ...statement, batchId: "Daily" } },
    { cashTreatment: "refund" }, { incomeType: "interest" }, { categoryId: "salary" }]) {
    expect(statementPairs({ ...profile, incomes: [{ ...credit, ...change }] }).size).toBe(0);
  }
  for (const extra of [leg("Third"), { ...credit, amount: 8 }]) {
    expect(statementPairs({ ...profile, incomes: [credit, extra] }).size).toBe(0);
  }
  expect(statementPairs({ ...profile, incomes: [{ ...credit, statement: { ...statement, reference: "" } }] }).size).toBe(2);
});

test("stale, reversed, linked and loan-matched entries cannot be marked", () => {
  const apply = state => statementPairPatch(state, { debit, credit });
  expect(() => apply({ ...profile, incomes: [{ ...credit }] })).toThrow();
  expect(() => statementPairPatch(profile, { debit: credit, credit: debit })).toThrow();
  const opening = { kind: "open", id: "one", name: "Daily", type: "Savings", currency: "INR", value: 5000, group: "", date };
  const link = paymentLink("expenses", debit, "one", "move");
  expect(() => apply({ ...profile, accountBook: { version: 1, events: [opening, link] } })).toThrow();
  const payment = { kind: "payment", id: "p", date, before: 2000, principal: 1234, interest: 0,
    fee: 0, after: 766, currency: "INR", scale: 2, expenseKey: cashKey("expenses", debit.id) };
  expect(statementPairs({ ...profile, liabilities: [{ id: 1, value: 7.66, payments: [payment] }] }).size).toBe(0);
});
