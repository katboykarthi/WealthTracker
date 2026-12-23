import { computeGaps, getDefaultTargets, mapAssetsToCategories } from "../pages/Allocation/allocationHelpers";
import { buildMonthlyTrendData, filterByRange, getDateRangeForFilter, parseEntryDate } from "./dateFilters";
import { calcOutstanding, calcPctPaid } from "./liabilityCalc";
import { buildSnapshotChartData } from "./formatting";

test("allocation accounts for unrecognised assets and groups fixed income", () => {
  const totals = mapAssetsToCategories([
    { typeId: "epf", value: 1200 }, { typeId: "fd", value: 800 },
    { typeId: "legacy", value: 500 },
  ]);
  expect(totals.fixed_income).toBe(2000);
  expect(totals.other).toBe(500);
  expect(Object.values(totals).reduce((sum, n) => sum + n, 0)).toBe(2500);
  expect(Object.values(getDefaultTargets()).reduce((sum, n) => sum + n, 0)).toBe(100);
});

test("allocation gaps respect the half percentage point tolerance", () => {
  const cash = value => computeGaps({ cash: 10 }, { cash: value }, 1000).find(row => row.id === "cash");
  expect(cash(105).actionType).toBe("neutral");
  expect(cash(107)).toMatchObject({ actionType: "reduce", actionAmount: 7 });
  expect(cash(90)).toMatchObject({ actionType: "add", actionAmount: 10 });
});

test("legacy liabilities retain their explicit balance without EMI details", () => {
  expect(calcOutstanding({ value: 3000, principal: 5000 })).toBe(3000);
  expect(calcPctPaid({ value: 3000, principal: 5000 })).toBe(40);
});

test("a paid-off zero-interest loan never produces a negative balance", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date(2026, 4, 15));
    const record = { principal: 1000, emi: 300, startDate: "2026-01-15" };
    expect(calcOutstanding(record)).toBe(0);
    expect(calcPctPaid(record)).toBe(100);
  } finally {
    jest.useRealTimers();
  }
});

test("snapshots on the same date remain individually identifiable", () => {
  const rows = buildSnapshotChartData([
    { date: "2026-06-12", value: 1000 }, { date: "2026-06-12", value: 1500 },
  ]);
  expect(rows[0].chartKey).not.toEqual(rows[1].chartKey);
  expect(rows[0].historyLabel).not.toEqual(rows[1].historyLabel);
  expect(rows.map(r => r.value)).toEqual([1000, 1500]);
});

test("rolling reports include the entire final calendar day and exclude tomorrow", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date(2026, 11, 23, 12));
    const range = getDateRangeForFilter("3m");
    const today = { date: "2026-12-23", amount: 25 };
    const evening = { date: "2026-12-23T23:59:59", amount: 10 };
    const entries = [today, evening, { date: "2026-12-24", amount: 30 }];
    expect(parseEntryDate(today)).toEqual(new Date(2026, 11, 23));
    expect(filterByRange(entries, range)).toEqual([today, evening]);
    expect(buildMonthlyTrendData(entries, [], range)[0].income).toBe(35);
  } finally {
    jest.useRealTimers();
  }
});
