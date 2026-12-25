import { annualReturns, stockPerformance } from "./performance";
import { recordAction, recordTrade } from "./trades";
import { valueWealth } from "./valuation";
import { updatePrice } from "./priceUpdates";

const flows = rows => annualReturns(rows.map(([date, amount]) => ({ date, amount })));
const start = "2022-01-01";
const end = "2023-01-01";
const buy = { currency: "USD", kind: "buy", date: start, price: "10", quantity: "10", fee: "1", id: "b", name: "Test" };
const stock = recordTrade(null, buy);
const project = (records, day = end) => valueWealth(records, [], "USD", day).holdings;
const update = (record, price) => updatePrice(project([record])[0], { price }, new Date(2023, 0, 1));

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
