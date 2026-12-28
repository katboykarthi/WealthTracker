import { activityReport, activityRows, filterActivity, spending, totalsFor } from "./activityData";
import { changePlan, emptyPlan } from "./plan";

const date = "2024-02-29";
const a = { kind: "open", id: "a", name: "Daily", type: "Savings", currency: "INR", group: "", date, value: 12 };
const b = { ...a, id: "b", name: "Travel", currency: "JPY", value: -5 };
const move = { kind: "transfer", id: "m", account: "a", to: "b", value: 10, received: 1, note: "Trip", date };
const undo = { kind: "undo", id: "u", original: "m", date };
const book = { version: 1, events: [a, b, move, undo] };
const entry = { date, amount: 1.2, id: 0, name: "Ticket", categoryId: "trip" };
const cash = { moneyPlan: changePlan(emptyPlan, { type: "create", id: "trip", kind: "expense", name: "Trips" }),
  currency: "INR", allExpenses: [entry, { ...entry, id: "0", categoryId: undefined, amount: 4 }],
  allIncomes: [{ ...entry, cashTreatment: "refund", amount: 2 }, { ...entry, id: 1, currency: "USD" }] };

test("weekly cash entries retain their separate recurring identities", () => {
  const events = [{ id: "t", kind: "template", date: "2024-02-01", weekly: true,
    currency: "INR", group: "expenses", value: 120, name: "Ticket" }];
  const allExpenses = ["2024-02-01", "2024-02-08"].map(day => {
    events.push({ id: "post-" + day, date: day, template: "t", kind: "repeat", weekly: true });
    return { ...entry, date: day, id: "weekly-t-" + day };
  });
  const { rows } = activityRows({ ...cash, allExpenses, allIncomes: [] }, { version: 1, events });
  expect(rows.map(item => item.recurring)).toEqual([true, true]);
  expect(totalsFor(rows).expense).toBe(2.4);
});

test("filtered report retains both transfer scales and reversal without private metadata", () => {
  const { rows } = activityRows(cash, book);
  const report = activityReport(filterActivity(rows, { accountId: "b" }), "INR");
  expect(report.transactions).toEqual([{ date, name: "Daily to Travel", kind: "transfer", creditDate: date,
    reversedOn: date, debit: { account: "Daily", currency: "INR", scale: 2, amountMinor: 10 },
    credit: { account: "Travel", currency: "JPY", scale: 0, amountMinor: 1 } }]);
});

test("export includes every match, preserves refunds and flags unreadable amounts", () => {
  const allIncomes = Array.from({ length: 65 }, (_, id) => ({ ...entry, id, cashTreatment: "refund",
    notes: "Private", statement: { reference: "Private" }, amount: id ? 1.2 : "bad" }));
  const { rows } = activityRows({ ...cash, allIncomes }, book);
  const report = activityReport(filterActivity(rows, { kind: "refund", query: "Private" }), "INR");
  expect(report.transactions).toHaveLength(65);
  expect(report.transactions[0].amountMinor).toBeNull();
  expect(report.transactions[64]).toEqual({ date, name: "Ticket", kind: "refund", category: "Trips",
    direction: "credit", currency: "INR", scale: 2, amountMinor: 120 });
  expect(JSON.stringify(report)).not.toContain("Private");
});

test("one reversed pair, two inspectable legs, no cash flow and typed source keys", () => {
  const { rows } = activityRows(cash, book);
  expect(new Set(rows.map(row => row.id)).size).toBe(4);
  const filtered = filterActivity(rows, { accountId: "b", query: "TRIP" });
  expect(filtered).toHaveLength(1);
  expect(filtered[0]).toMatchObject({ credit: date, reversal: date, accountIds: ["a", "b"] });
  expect(totalsFor(filtered)).toEqual({ income: 0, expense: 0, net: 0 });
  expect(filterActivity(rows, { period: "2024-03" })).toEqual([]);
});

test("category drill-down reconciles refunds, unassigned purchases and scoped filters", () => {
  const { rows } = activityRows(cash, book);
  const { categories } = spending(rows, "INR");
  expect(categories.map(row => row.value)).toEqual([-0.8, 4]);
  expect(categories[0].rows).toHaveLength(2);
  expect(totalsFor(rows).expense).toBe(3.2);
  expect(totalsFor(filterActivity(rows, { accountId: "__none", kind: "refund", categoryId: "trip" })).expense).toBe(-2);
  expect(totalsFor(filterActivity(rows, { categoryId: "__uncategorized__" })).expense).toBe(4);
});
