import { computeGaps, getDefaultTargets, mapAssetsToCategories } from "../pages/Allocation/allocationHelpers";
import { buildMonthlyTrendData, filterByRange, getDateRangeForFilter, parseEntryDate } from "./dateFilters";
import { calcEndDate, calcOutstanding, calcPctPaid, recordedBalance } from "./liabilityCalc";
import { buildSnapshotChartData, formatBalance, formatCurrency, formatPercent } from "./formatting";

test("compact currency formatting places minus sign before symbol and avoids negative zero", () => {
  expect(formatCurrency(-35500, "INR")).toBe("−₹35.5K");
  expect(formatCurrency(-120000, "INR")).toBe("−₹1.20L");
  expect(formatCurrency(15000000, "INR")).toBe("₹1.50Cr");
  expect(formatCurrency(-35500, "USD")).toBe("−USD 35.5K");
  expect(formatCurrency(2500000, "USD")).toBe("USD 2.50M");
  expect(formatCurrency(0, "INR")).toBe("₹0");
  expect(formatCurrency(-0, "INR", { signed: true })).toBe("₹0");
  expect(formatCurrency(12500, "INR", { signed: true })).toBe("+₹12.5K");
  expect(formatPercent(-19.6)).toBe("−19.6%");
  expect(formatPercent(-0.01, 1)).toBe("0.0%");
});

test("cash summary preserves two digits, signs and unavailable values", () => {
  expect(formatBalance(5450.5, "INR", false, 2)).toBe("₹5,450.50");
  expect(formatBalance(59549.5, "INR", true, 2)).toBe("+₹59,549.50");
  expect(formatBalance(-0.1, "INR", true, 2)).toBe("−₹0.10");
  expect(formatBalance(0, "INR", true, 2)).toBe("₹0.00");
  expect(formatBalance(null, "INR", true, 2)).toBe("—");
  expect(formatBalance(5450.5, "INR")).toBe("₹5,450.5");
  expect(formatBalance(123456.78, "INR", false, 2)).toBe("₹1,23,456.78");
  expect(formatBalance(123456.78, "USD", false, 2)).toBe("USD 123,456.78");
});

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

test("a zero recorded balance remains zero regardless of principal", () => {
  expect(recordedBalance({ principal: 1200, value: 0 })).toBe(0);
  expect(calcOutstanding({ principal: 1200, value: 0 })).toBe(0);
  expect(recordedBalance({ principal: 1200 })).toBe(1200);
  expect(calcOutstanding({ value: 500, startDate: "2020-01-01", emi: 100 })).toBe(500);
});

test("a scheduled EMI is independent of the saved amount", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date(2026, 2, 1));
    const loan = { principal: 1000, value: 960, emi: 150, startDate: "2026-01-01" };
    expect(calcOutstanding(loan)).toBe(700);
    expect(recordedBalance(loan)).toBe(960);
  } finally {
    jest.useRealTimers();
  }
});

test("projected end dates clamp to the last day of the target month", () => {
  expect(calcEndDate(100, 100, "2024-01-31")).toBe("2024-02-29");
  expect(calcEndDate(200, 100, "2024-12-31")).toBe("2025-02-28");
  expect(calcEndDate(100000000000, 0.01, "2026-01-01")).toBeNull();
});
