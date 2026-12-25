import { wrappedSummary } from "./summary";
import { valueWealth } from "../wealth/valuation";

const day = "2026-06-30";
const wealth = valueWealth([
  { id: 1, typeId: "cash", value: 75, currency: "INR" },
  { id: 2, typeId: "stocks", value: 25, currency: "INR" },
  { id: 3, typeId: "cash", value: 500, currency: "USD" },
], [], "INR", day);
const cash = { currency: "INR", incomes: [], expenses: [] };
const summary = data => wrappedSummary({ cash, wealth, ...data }, day);
const row = { name: "Private narration", date: "2026-03-01", amount: 100 };
const transfer = { ...row, date: "2026-05-01", cashTreatment: "transfer" };

test("annual totals apply refunds once, omit transfers and isolate year, currency and future days", () => {
  const report = summary({ cash: { ...cash, incomes: [row, transfer, { ...row, cashTreatment: "refund", amount: 10 },
    { ...row, currency: "USD" }, { ...row, date: "2025-12-31" }, { ...row, date: "2026-07-01" }],
    expenses: [transfer, { ...row, amount: 50, category: "Food" }, { amount: 10, month: "2026-04" }] } });
  expect(report.streaks).toEqual({ snapshotsSaved: 0, activeMonths: 2 });
  expect(report.cashFlow).toMatchObject({ incomeLabel: "₹100", expenseLabel: "₹50", netLabel: "+₹50",
    topMonthLabel: "Mar 2026", savingsRatePct: 50 });
  expect(report.topCategories[0]).toEqual({ label: "Food", amountLabel: "₹50", sharePct: 83 });
  expect(report.netWorth).toEqual({});
  expect(JSON.stringify(report)).not.toContain(row.name);
});

test("net worth uses actual time order and excludes invalid, future and foreign observations", () => {
  const snapshot = { timestamp: new Date(2026, 1, 1, 9).toISOString(), value: 80 };
  const report = summary({ snapshots: [{ ...snapshot, timestamp: new Date(2026, 1, 1, 11).toISOString(), value: 120 },
    { ...snapshot, currency: "USD" }, { ...snapshot, value: null }, { ...snapshot, timestamp: "bad" }, snapshot,
    { date: "2026-07-01", value: 30 }] });
  expect(report.netWorth).toMatchObject({ points: [80, 120], changePctLabel: "+50.0%", direction: "up" });
  expect(report.cashFlow.savingsRatePct).toBeNull();
  expect(report.cashFlow.incomeLabel).toBeNull();
  expect(report.cashFlow.incomeRatioPct).toBeNull();
});

test("no trend or rate is invented from incomplete history or zero income", () => {
  const snapshot = { date: day, value: 0 };
  expect(summary({ snapshots: [snapshot], cash: { ...cash, incomes: [transfer] } }).hasEnoughData).toBe(false);
  const report = summary({ snapshots: [snapshot, { ...snapshot, date: "2026-01-01" }], cash: { ...cash, expenses: [row] } });
  expect(report.netWorth).toMatchObject({ direction: "flat", changePctLabel: null });
  expect(report.cashFlow).toMatchObject({ savingsRatePct: null, incomeRatioPct: 0, netLabel: "−₹100" });
  expect(summary({ cash: { ...cash, incomes: [{ ...row, amount: "invalid" }] } }).cashFlow.netLabel).toBeNull();
});

test("current mix and linked goals use the selected portfolio without leaking goal names", () => {
  const goals = [{ name: "Private goal", trackBy: "asset", target: 75, linkedAssetId: 1 }];
  const report = summary({ cash: { ...cash, incomes: [row] }, goals });
  expect(report.allocation.slices.map(slice => slice.sharePct)).toEqual([75, 25]);
  expect(report.goals).toEqual({ completedCount: 1, totalCount: 1 });
  expect(JSON.stringify(report)).not.toContain(goals[0].name);
  const foreign = summary({ cash: { ...cash, currency: "USD", incomes: [{ ...row, currency: "USD" }] }, goals });
  expect(foreign.allocation.slices.map(slice => slice.sharePct)).toEqual([100]);
  expect(foreign.goals.totalCount).toBe(0);
});
