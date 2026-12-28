import { availableCash, cashKey, paymentLink, readBook } from "../accounts/book";
import { checkStatementPatch, statementPatch } from "../imports/statementPosting";
import { linkStatementPatch, statementLinks } from "../imports/statementLinks";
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
  expect([...pairs.get(credit)()]).toEqual([...pairs.get(debit)()]);
  const patch = statementPairPatch(state, [...pairs.get(credit)()][0]);
  expect(patch).toEqual({ expenses: [unrelated, { ...debit, cashTreatment: "transfer" }],
    incomes: [{ ...credit, cashTreatment: "transfer" }] });
  expect(cashTotals(patch.incomes, patch.expenses)).toEqual({ income: 0, expense: 7, net: -7 });
  expect(statementPairs(patch).size).toBe(0);
  expect(debit.cashTreatment).toBeUndefined();
  expect(credit.cashTreatment).toBeUndefined();
});

test("requires unique IDs, distinct accounts, compatible references and exact INR amounts", () => {
  const statement = credit.statement;
  for (const change of [{ amount: 12.35 }, { currency: "USD" }, { date: "2026-01-01" },
    { month: "2026-02" }, { statement: undefined }, { statement: { ...statement, account: " DAILY " } },
    { statement: { ...statement, reference: "different" } }, { statement: { ...statement, batchId: "Daily" } },
    { cashTreatment: "refund" }, { incomeType: "interest" }, { categoryId: "salary" }]) {
    expect(statementPairs({ ...profile, incomes: [{ ...credit, ...change }] }).size).toBe(0);
  }
  expect(statementPairs({ ...profile, incomes: [credit, { ...credit, amount: 8 }] }).size).toBe(0);
  expect(statementPairs({ ...profile, incomes: [{ ...credit, statement: { ...statement, reference: "" } }] }).size).toBe(2);
});

test("later credits need matching references within three calendar days, including leap day", () => {
  const out = { ...debit, date: "2024-02-28", month: "2024-02" };
  const incoming = { ...credit, date: "2024-03-02", month: "2024-03",
    statement: { ...credit.statement, reference: " ABC " } };
  const state = { expenses: [out], incomes: [incoming] };
  const pairs = statementPairs(state);
  expect([...pairs.get(incoming)()]).toEqual([{ debit: out, credit: incoming }]);
  const patch = statementPairPatch(state, { debit: out, credit: incoming });
  expect(patch.expenses[0].date).toBe(out.date);
  expect(patch.incomes[0].month).toBe(incoming.month);
  for (const change of [{ date: "2024-03-03" }, { statement: { ...credit.statement, reference: "" } },
    { statement: { ...credit.statement, reference: "unrelated" } }]) {
    expect(statementPairs({ ...state, incomes: [{ ...incoming, ...change }] }).size).toBe(0);
  }
});

test("review can choose either direction without changing the other candidates", () => {
  const extra = leg("Third");
  const later = { ...leg("Fourth"), date: "2026-01-03" };
  const state = { expenses: [extra, debit], incomes: [later, credit] };
  const pairs = statementPairs(state);
  expect([...pairs.get(debit)()].map(item => item.credit)).toEqual([credit, later]);
  expect([...pairs.get(later)()].map(item => item.debit)).toEqual([extra, debit]);
  const patch = statementPairPatch(state, { debit, credit: later });
  expect(patch.incomes[1]).toBe(credit);
  expect(patch.expenses[0]).toBe(extra);
  expect(statementPairs(patch).size).toBe(2);
  expect(() => statementPairPatch(patch, { debit, credit })).toThrow();
});

test("stale, reversed, partially linked and loan-matched entries cannot be marked", () => {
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

const bank = { kind: "open", id: "one", name: "Main", type: "Savings", currency: "INR", value: 5000, group: "", date };
const reserve = { ...bank, id: "two", name: "Vault" };
const from = paymentLink("expenses", debit, bank.id, "sent");
const to = paymentLink("incomes", credit, reserve.id, "received");
const posted = { ...profile, accountBook: { version: 1, events: [bank, reserve, from, to] } };

test("review requires both current postings, distinct accounts and exact source values", () => {
  const [choice] = statementPairs(posted).get(debit)();
  expect(choice).toMatchObject({ fromName: "Main", toName: "Vault" });
  expect(() => statementPairPatch(posted, { debit, credit })).toThrow();
  for (const changed of [{ ...to, account: bank.id }, { ...to, value: 1200 }, { ...to, date: "2026-01-03" }]) {
    const stale = { ...posted, accountBook: { version: 1, events: [bank, reserve, from, changed] } };
    expect(statementPairs(stale).size).toBe(0);
    expect(() => statementPairPatch(stale, choice)).toThrow();
  }
});

test("classification preserves balances and import undo reverses only the selected batch", () => {
  const [choice] = statementPairs(posted).get(credit)();
  const paired = { ...posted, ...statementPairPatch(posted, choice) };
  const balances = state => [...readBook(state.accountBook).accounts.values()].map(account => account.balance);
  expect(balances(paired)).toEqual([3766, 6234]);
  expect(availableCash(paired).get(from.key)).toBeNull();
  expect(statementPairs(paired).size).toBe(0);
  expect(statementLinks(paired, "Daily", bank.id, true)[0].error).toBe("");
  const undone = statementPatch(paired, { undoStatement: "Daily", reviewedBook: paired.accountBook });
  checkStatementPatch(paired, undone);
  expect(undone.expenses).toEqual([]);
  expect(undone.incomes).toEqual(paired.incomes);
  expect(balances(undone)).toEqual([5000, 6234]);
  expect(statementLinks(undone, "Reserve", reserve.id, true)[0].error).toBe("");
});

test("reversing just the posting keeps both exclusions and prevents a second link", () => {
  const [choice] = statementPairs(posted).get(debit)();
  const paired = { ...posted, ...statementPairPatch(posted, choice) };
  const reversed = linkStatementPatch(paired, {
    reviewedBook: paired.accountBook, reviewedExpenses: paired.expenses, reviewedIncomes: paired.incomes,
    linkStatement: { batchId: "Daily", accountId: bank.id, reverse: true, keys: [from.key], operationId: "unlink" },
  });
  checkStatementPatch(paired, reversed);
  expect(reversed.expenses).toBe(paired.expenses);
  expect(reversed.incomes).toBe(paired.incomes);
  expect(readBook(reversed.accountBook).accounts.get(bank.id).balance).toBe(5000);
  expect(statementLinks(reversed, "Daily", bank.id, false)[0].error).toMatch(/transfer status/);
  expect(() => paymentLink("expenses", reversed.expenses[0], bank.id, "again")).toThrow();
});
