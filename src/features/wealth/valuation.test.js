import { depositEstimate } from "./deposits";
import { localDay } from "./calendar";
import { editPosition, positionValue } from "./amounts";
import { priceInfo, priceFields } from "./prices";
import { valueWealth, snapshotTrend } from "./valuation";

const asOf = "2026-03-31";
const fd = Object.freeze({ id: 1, typeId: "fd", name: "Example FD", principal: 10000, invested: 10000,
  value: 10000, startDate: "2025-01-31", tenureMonths: 12, rate: 8 });
const stock = { id: 2, name: "Sample", typeId: "stocks", shares: 0.5, cmp: 2.01, value: 1.005 };
const portfolio = (assets, loans = []) => valueWealth(assets, loans, "INR", asOf);

test("calendar anniversaries clamp without drifting, and a mature deposit stops accruing", () => {
  expect(depositEstimate(fd, "2025-01-30")).toMatchObject({ value: 0, state: "scheduled" });
  expect(depositEstimate(fd, "2025-01-31").value).toBe(10000);
  expect(depositEstimate(fd, "2025-04-30").value).toBe(10200);
  expect(depositEstimate(fd, "2025-07-31").value).toBe(10404);
  expect(depositEstimate(fd, "2026-01-31")).toMatchObject({
    value: 10824.32, maturityAmount: 10824.32, maturityDate: "2026-01-31", state: "matured",
  });
  expect(depositEstimate(fd, "2099-04-30").value).toBe(10824.32);
  expect(depositEstimate({ ...fd, startDate: "2024-01-31", tenureMonths: 1 }, asOf).maturityDate).toBe("2024-02-29");
  expect(depositEstimate({ ...fd, startDate: "2024-02-29" }, asOf).maturityDate).toBe("2025-02-28");
});

test("partial periods use calendar days and no time-of-day dependence", () => {
  expect(localDay(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01");
  expect(localDay(new Date(2026, 0, 1, 23, 59))).toBe("2026-01-01");
  expect(depositEstimate(fd, "2025-02-14").value).toBeCloseTo(10000 * 1.02 ** (0.5 / 3), 2);
  expect(depositEstimate({ ...fd, principal: 88.45, rate: 0 }, asOf).value).toBe(88.45);
});

test.each([{ rate: -4 }, { startDate: "2025-02-29" }, { startDate: "" }, { tenureMonths: 0 },
  { tenureMonths: 1.3 }, { principal: [12] }, { principal: "12.456" }, { rate: "NaN" }, { tenureMonths: 2e25 }])(
  "invalid or incomplete terms do not replace recorded balances %j", fields => {
    const asset = { ...fd, ...fields, value: 91.05 };
    expect(depositEstimate(asset, asOf)).toBeNull();
    expect(portfolio([asset]).totalAssets).toBe(91.05);
  });

test("deposit valuation is read-only, respects imported values and excludes planned principal", () => {
  const result = portfolio([fd]);
  expect(result.assets[0]).toMatchObject({ value: 10824.32, gain: 824.32, record: fd });
  expect(result.estimatedCount).toBe(1);
  expect(fd.value).toBe(10000);
  expect(portfolio([{ ...fd, holdingImport: { batchId: "a" }, value: 11111 }]).totalAssets).toBe(11111);
  const future = portfolio([{ ...fd, startDate: "2027-01-01" }]);
  expect(future.totalAssets).toBe(0);
  expect(future.assets[0].gain).toBeNull();
});

test("positions use decimal products with one half-up rounding per monetary amount", () => {
  expect(positionValue("0.5", "2.01", "1.01")).toMatchObject({ value: 1.01, invested: 0.51, pnl: 0.5 });
  expect(positionValue("0.000000000000000001", "5000000000000000", "")?.value).toBe(0.01);
  expect(positionValue("1.000000000000000001", "10", "")?.quantity).toBe("1.000000000000000001");
  expect(positionValue("1", "20", "", { totalCost: "11.13" })).toMatchObject({ invested: 11.13, pnl: 8.87 });
  expect(positionValue("2", "5", "")).toMatchObject({ invested: null, pnl: null, pnlPct: null });
});

test("edits preserve recorded totals when rounded unit prices cannot reproduce them", () => {
  const record = { ...stock, shares: 3, cmp: 3.33, avgPrice: 1.33, value: 10, invested: 4 };
  expect(editPosition(record, "3.00", "3.330", "1.33")).toMatchObject({ value: 10, invested: 4, pnl: 6 });
  expect(editPosition(record, "3", "4", "1.33")).toMatchObject({ value: 12, invested: 4, pnl: 8 });
  expect(editPosition(record, "3", "3.33", "")).toMatchObject({ value: 10, invested: null, pnl: null });
  expect(editPosition(record, "4", "3.33", "1.33")).toMatchObject({ value: 13.32, invested: 5.32 });
  expect(editPosition({ ...record, avgPrice: null }, "3", "3.33", "")).toMatchObject({ invested: 4 });
});

test.each([["NaN", "2"], ["", "1"], [1, -2], [1, "1x"], [0, 5], [1, 1, -1], [0.01, 0.01], [1e10, 1000]])(
  "invalid, sub-paise or unsupported position %s × %s", (qty, price, average = "") => {
    expect(positionValue(qty, price, average)).toBeNull();
  });

test("missing costs and legacy zeros never produce invented gains, stale stored gains are ignored", () => {
  const result = portfolio([{ ...stock, invested: 0, pnl: 1.005 }, { ...stock, id: 3, avgPrice: 1.01, pnl: 13 },
    { typeId: "cash", id: 4, value: 500 }]);
  expect(result.assets.map(row => row.gain)).toEqual([null, 0.5, null]);
  expect(result).toMatchObject({ totalAssets: 502.02, gain: 0.5, cost: 0.51, covered: 1 });
  expect(portfolio([stock])).toMatchObject({ cost: null, gain: null, covered: 0 });
});

test("read numeric strings, sum minor units and keep currencies separate", () => {
  const result = portfolio([stock, { id: 3, value: "0.10" }, { value: 95, currency: "USD" }],
    [{ principal: 90, value: "0.11" }, { principal: 12, value: 0 }, { value: 100, currency: "EUR" }]);
  expect(result).toMatchObject({ totalAssets: 1.11, totalLiabilities: 0.11, netWorth: 1, excluded: 2 });
  expect(result.holdings).toHaveLength(3);
  expect(portfolio([], [{ principal: "1200.51" }]).netWorth).toBe(-1200.51);
});

test("the trend retains legacy snapshots and separates currency-specific observations", () => {
  const history = [{ value: 12 }, { currency: "USD", value: 9 }, { currency: "INR", value: -1 }];
  expect(snapshotTrend(history, "INR")).toEqual([history[0], history[2]]);
  expect(history).toHaveLength(3);
});

test.each([null, "x", "", Infinity, -5, true])("unusable balances block misleading snapshots (%s)", value => {
  expect(portfolio([{ value }]).netWorth).toBeNull();
  expect(portfolio([], [{ value }]).netWorth).toBeNull();
});

test("price age uses the observation day, never the import time or a notes edit", () => {
  const price = { priceSource: "mfapi", priceAsOf: "2026-03-23", priceUpdatedAt: "2026-03-31T06:10:00Z" };
  expect(priceInfo({ ...stock, ...price }, asOf)).toMatchObject({ review: true, day: "2026-03-23" });
  expect(priceInfo({ ...stock, ...price, priceAsOf: "2026-03-24" }, asOf).review).toBe(false);
  expect(priceInfo({ ...stock, ...price, priceAsOf: "2026-04-01" }, asOf).review).toBe(true);
  expect(priceInfo({ ...stock, holdingImport: { importedAt: asOf } }, asOf).review).toBe(true);
  expect(priceFields({ ...stock, ...price }, "2.010", null)).toEqual({});
  expect(priceFields(stock, "2.02", null)).toMatchObject({ priceSource: "manual" });
});
