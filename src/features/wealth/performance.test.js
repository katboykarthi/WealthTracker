import { annualReturns, combinedStockPerformance, stockPerformance } from "./performance";
import { recordAction, recordTrade } from "./trades";
import { valueWealth } from "./valuation";
import { updatePrice } from "./priceUpdates";

const flows = rows => annualReturns(rows.map(([date, amount]) => ({ date, amount })));
const start = "2022-01-01";
const end = "2023-01-01";
const buy = { currency: "USD", kind: "buy", date: start, price: "10", quantity: "10", fee: "1", id: "b", name: "Test" };
const stock = recordTrade(null, buy);
test("a cash-only reverse split closes the holding with one receipt in performance", () => {
  const closed = recordAction(stock, { kind: "split", id: "close", count: "1", per: "11",
    date: end, market: "120", cash: "111.10", currency: "USD" });
  expect(closed).toMatchObject({ shares: 0, invested: 0, realizedMinor: 1010 });
  const result = stockPerformance(project([closed]), "USD", end);
  expect(result.rows[0].flows).toEqual([{ date: start, amount: -10100 }, { date: end, amount: 11110 }]);
  expect(result.xirr).toBeCloseTo(0.1, 9);
});
const project = (records, day = end) => valueWealth(records, [], "USD", day).holdings;
const update = (record, price) => updatePrice(project([record])[0], { price }, new Date(2023, 0, 1));

const dividend = { id: "inc", name: "Unrelated narration", currency: "USD", amount: "10.10",
  incomeType: "dividend", date: end, linkedAssetId: stock.id };

test("linked dividends are optional, paid once and converted on the payment date", () => {
  const assets = project([update(stock, "10.10")]);
  const payouts = [dividend, { ...dividend, id: "other", linkedAssetId: null, name: stock.name }];
  const result = stockPerformance(assets, "USD", end, payouts);
  expect(result).toMatchObject({ dividends: 1, totalDividends: 2 });
  expect(result.rows[0].xirr).toBeCloseTo(0.1, 9);
  expect(result.cagr).toBeCloseTo(0.1, 9);
  expect(stockPerformance(assets, "USD", end, payouts, false).xirr).toBeCloseTo(0, 9);
  const mid = "2022-07-02";
  const rates = new Map([[start, "80"], [end, "80"]]);
  const payment = [{ ...dividend, date: mid }];
  expect(combinedStockPerformance(assets, rates, end, payment).missingRate).toBe(true);
  rates.set(mid, "90");
  const combined = combinedStockPerformance(assets, rates, end, payment);
  expect(combined.cagr).toBeNull();
  expect(combined.quotes[1].rate).toBe("90");
  expect(combined.xirr).toBeCloseTo(flows([[start, -808000], [mid, 90900], [end, 808000]]).xirr, 9);
  expect(combinedStockPerformance(assets, rates, end, payment, false).xirr).toBeCloseTo(0, 9);
});

test("unmatched, duplicate, invalid and reclassified payments stay out of returns", () => {
  const assets = project([update(stock, "10.10")]);
  for (const change of [{ date: "2021-12-31" }, { date: "2023-01-02" }, { month: "2022-12" },
    { date: "2022-02-29" }, { currency: "INR" }, { amount: "invalid" }, { incomeType: "interest" },
    { cashTreatment: "transfer" }, { cashTreatment: "refund" }, { linkedAssetId: "missing" }]) {
    expect(stockPerformance(assets, "USD", end, [{ ...dividend, ...change }]).dividends).toBe(0);
  }
  expect(stockPerformance(assets, "USD", end, [dividend, dividend]).dividends).toBe(0);
  expect(stockPerformance([...assets, ...assets], "USD", end, [dividend]).dividends).toBe(0);
  expect(stockPerformance(project([stock]), "USD", end, [dividend]).dividends).toBe(0);
});

test("a payment after closing a position is included and extends its return period", () => {
  const sold = recordTrade(stock, { ...buy, kind: "sell", id: "s", date: "2022-10-10" });
  const report = stockPerformance(project([sold]), "USD", end, [dividend]);
  expect(report).toMatchObject({ dividends: 1, end, cagr: null });
  expect(report.xirr).toBeGreaterThan(0);
});

test("a dividend between buys can have one provable XIRR, while ambiguous returns remain unavailable", () => {
  const series = [[start, -10000], [end, 500], ["2024-01-01", -4000]];
  const last = "2024-12-31";
  for (const growth of [0.9, 1, 1.1]) {
    const terminal = Math.round(10000 * growth ** 3 - 500 * growth ** 2 + 4000 * growth);
    expect(flows([...series, [last, terminal]]).xirr).toBeCloseTo(growth - 1, 9);
  }
  expect(flows([[start, -100], [end, 400], ["2024-01-01", -500], [last, 200]]).xirr).toBeNull();
});

test("combined returns revalue USD flows on their own dates and count eligible INR and USD stocks", () => {
  const rupees = recordTrade(null, { ...buy, currency: "INR" });
  const assets = project([update(stock, "10.10"), update(rupees, "11.11"), stock]);
  const rates = new Map([["2021-12-31", "80"], [end, "88"]]);
  const result = combinedStockPerformance(assets, rates, end);
  expect(result.included).toBe(2);
  expect(result.rows).toHaveLength(3);
  expect(result.quotes[0]).toEqual({ date: start, asOf: "2021-12-31", rate: "80" });
  expect(result.xirr).toBeCloseTo(0.1, 9);
  expect(result.cagr).toBeCloseTo(0.1, 9);
  rates.delete("2021-12-31");
  expect(combinedStockPerformance(assets, rates, end)).toMatchObject({
    xirr: null, cagr: null, reason: expect.stringContaining(start),
  });
});

test("USD purchases round once per day and unsafe conversions block the combined return", () => {
  const cent = recordTrade(null, { ...buy, quantity: "1", price: "0.01", fee: "0" });
  const assets = project([update(cent, "0.02"), update(cent, "0.02")]);
  const rates = new Map([[start, "82.5"], [end, "82.5"]]);
  expect(combinedStockPerformance(assets, rates, end).xirr).toBeCloseTo(1, 9);
  rates.set(start, "999999999999");
  expect(combinedStockPerformance(project([update(stock, "11")]), rates, end).xirr).toBeNull();
});

test("XIRR matches Microsoft's irregular cash flow example across leap day", () => {
  const result = flows([["2008-01-01", -1000000], ["2008-03-01", 275000], ["2008-10-30", 425000],
    ["2009-02-15", 325000], ["2009-04-01", 275000]]);
  expect(result.xirr).toBeCloseTo(0.373362535, 8);
  expect(result.cagr).toBeNull();
});

test("CAGR and XIRR agree on two net dates, including losses and unchanged value", () => {
  for (const value of [2000, 8100, 10000, 12100]) {
    const result = flows([["2024-01-01", value], [start, -9900], [start, -100]]);
    expect(result.cagr).toBeCloseTo(Math.sqrt(value / 10000) - 1, 10);
    expect(result.xirr).toBeCloseTo(result.cagr, 10);
  }
});

test("same day, unsafe amounts, invalid dates, missing sign and ambiguous roots stay unavailable", () => {
  for (const series of [[[start, -100], [start, 110]], [[start, -1], [end, 1.5]],
    [[start, -1], ["2023-02-29", 10]], [[start, -1], [end, 0]],
    [[start, -100], [end, 230], ["2024-01-01", -132]],
    [[start, -Number.MAX_SAFE_INTEGER], [start, -1], [end, 100]]]) {
    expect(flows(series)).toMatchObject({ cagr: null, xirr: null });
  }
});

test("the aggregate only uses eligible positions in the selected currency", () => {
  const current = update(stock, "11.11");
  const closed = recordTrade(stock, { ...buy, kind: "sell", date: end, price: "12.22", fee: "1", id: "s" });
  const opening = { typeId: "stocks", name: "Undated", currency: "USD", value: 100 };
  const inr = recordTrade(null, { ...buy, currency: "INR" });
  const report = stockPerformance(project([current, closed, opening, inr, stock]), "USD", end);
  expect(report.rows).toHaveLength(4);
  expect(report.included).toBe(2);
  expect(report.rows[0].xirr).toBeCloseTo(0.1, 9);
  expect(report.rows[1].xirr).toBeCloseTo(0.2, 9);
  expect(report.rows[2].reason).toMatch(/opening/);
  expect(report.rows[3].reason).toMatch(/price/);
  expect(report.xirr).toBeCloseTo(0.15, 9);
});

test("a split is noncash and a partial sale contributes only net proceeds", () => {
  const split = recordAction(stock, { id: "split", currency: "USD", kind: "split",
    date: "2022-03-01", count: "2", per: "1", market: "5" });
  const sold = recordTrade(split, { ...buy, id: "s", kind: "sell", date: "2022-07-01", price: "6" });
  const result = stockPerformance(project([update(sold, "5")]), "USD", end);
  expect(result.rows[0].flows.map(flow => flow.amount)).toEqual([-10100, 5900, 5000]);
  expect(result.xirr).toBeGreaterThan(0);
  expect(result.cagr).toBeNull();
});
