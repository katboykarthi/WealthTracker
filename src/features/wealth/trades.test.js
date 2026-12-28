import { correctTrade, recordAction, recordTrade, repriceStock, stockHistory } from "./trades";
import { portfolioReport, valueWealth } from "./valuation";

const day = "2024-03-10";
const first = { id: "b1", date: "2024-03-01", kind: "buy", quantity: "2.5", price: "10", fee: "0.50",
  currency: "USD", name: "Test stock" };
const trade = (stock, fields) => recordTrade(stock, { ...first, ...fields }, day);
const bought = trade(null, {});
const sale = { id: "s1", date: "2024-03-03", kind: "sell", quantity: "1", price: "15", fee: "0.25" };

const split = { id: "sp", kind: "split", currency: "USD", date: "2024-03-04", count: "2", per: "1", market: "5" };
const bonus = { ...split, id: "bn", kind: "bonus", count: "1", per: "2", market: "4" };

test("cash for two thirds of a split share consumes FIFO cost before dividing the retained lot", () => {
  const five = trade(null, { quantity: "5", fee: "0" });
  const action = { ...split, count: "1", per: "3", cash: "21" };
  const result = recordAction(five, action);
  expect(result).toMatchObject({ shares: 1, invested: 30, realizedMinor: 100 });
  expect(stockHistory(result).activity.at(-1)).toMatchObject({ fraction: "2 / 3", basis: 2000, gain: 100 });
  expect(recordAction(result, action)).toBe(result);
  expect(() => recordAction(result, { ...action, cash: "22" })).toThrow(/different details/);
  const closed = trade(result, { ...sale, date: day, price: "31", fee: "0" });
  expect(closed).toMatchObject({ shares: 0, invested: 0, realizedMinor: 200 });
  expect(() => correctTrade(result, first.id, { ...first, id: "changed", quantity: "8" })).toThrow(/earlier edit/);
});

test("a fractional split uses the oldest remaining cost and leaves later lots intact", () => {
  const added = trade(bought, { id: "b2", quantity: "2", price: "20", fee: "0" });
  const result = recordAction(added, { ...split, count: "1", per: "2", cash: "4" });
  expect(result).toMatchObject({ shares: 2, invested: 60.4, realizedMinor: -110 });
  const sold = trade(result, { ...sale, date: day });
  expect(sold.invested).toBe(40);
  expect(stockHistory(sold).activity.at(-1).basis).toBe(2040);
});

test("bonus cash settles only the new entitlement and corrects without changing prior shares", () => {
  const credited = recordAction(bought, { ...bonus, cash: "1.23" });
  expect(credited).toMatchObject({ shares: 3.5, invested: 25.5, realizedMinor: 123 });
  const corrected = recordAction(credited, { ...bonus, id: "fix", per: "3", cash: "2" }, bonus.id);
  expect(corrected).toMatchObject({ shares: 2.5, invested: 25.5, realizedMinor: 200 });
  const restored = recordAction(corrected, { ...bonus, id: "keep" }, "fix");
  expect(restored).toMatchObject({ shares: 3.75, realizedMinor: 0 });
});

test("cash needs a fraction and a positive cent amount", () => {
  for (const cash of ["0", "1.111", "-1", "bad"]) expect(() => recordAction(bought, { ...bonus, cash })).toThrow();
  expect(() => recordAction(bought, { ...split, cash: "1" })).toThrow(/no fractional/);
});

test("a split after a partial sale scales each open lot and preserves its exact unused cost", () => {
  const sold = trade(bought, sale);
  const added = trade(sold, { id: "b2", date: sale.date, quantity: "1", price: "20", fee: "0" });
  const adjusted = recordAction(added, split);
  expect(adjusted).toMatchObject({ shares: 5, invested: 35.3, realizedMinor: 455, value: 25, priceSource: "manual" });
  const later = trade(adjusted, { ...sale, date: day, id: "s2", quantity: "4" });
  expect(stockHistory(later).activity.at(-1)).toMatchObject({ basis: 2530, gain: 3445 });
  expect(later).toMatchObject({ shares: 1, invested: 10, realizedMinor: 3900 });
  expect(recordAction(adjusted, split)).toBe(adjusted);
  expect(recordAction(adjusted, { ...split, id: "reverse", date: day, count: "1", per: "2" }).shares).toBe(2.5);
  expect(() => recordAction(later, { ...split, id: "correction", count: "1", per: "2" }, "sp")).toThrow(/sell/);
  expect(() => correctTrade(later, "sp", { ...first, id: "replacement" })).toThrow();
});

test("bonus shares are a separate zero-cost lot and a correction replays later sales", () => {
  const credited = recordAction(bought, bonus);
  expect(credited).toMatchObject({ shares: 3.75, invested: 25.5, realizedMinor: 0, value: 15 });
  const sold = trade(credited, { ...sale, date: day, quantity: "2.5" });
  expect(sold).toMatchObject({ shares: 1.25, invested: 0, realizedMinor: 1175 });
  const corrected = recordAction(sold, { ...bonus, id: "fix", per: "1" }, bonus.id);
  expect(corrected).toMatchObject({ shares: 2.5, invested: 0, realizedMinor: 1175 });
  const closed = trade(corrected, { ...sale, id: "s2", date: day, quantity: "2.5" });
  expect(closed).toMatchObject({ shares: 0, invested: 0, realizedMinor: 4900 });
  expect(() => recordAction(closed, { ...split, date: day })).toThrow(/open position/);
});

test("portfolio export keeps known cost coverage, realized totals and currency separate", () => {
  const adjusted = recordAction(trade(bought, sale), split);
  const other = { name: "Private", value: 10, currency: "USD", typeId: "cash" };
  const { holdings, assets } = valueWealth([adjusted, other, { ...other, currency: "INR" }], [], "USD");
  expect(portfolioReport(holdings, "USD")).toBeNull();
  expect(portfolioReport(assets, "USD", day)).toEqual({ format: "wealthtracker-portfolio-v1",
    day, scale: 2, currency: "USD", holdings: 2, totalMinor: 2500, covered: 1, coveredMinor: 1500,
    costMinor: 1530, gainMinor: -30, trackedStocks: 1, realizedMinor: 455, reviewCount: 0, estimatedCount: 0 });
  expect(portfolioReport([{ ...assets[0], amountMinor: null }], "USD")).toBeNull();
});

test.each([{ count: "0" }, { per: "0" }, { count: "1" }, { per: "3" }, { count: "2.5" },
  { market: "0" }, { date: "2024-02-29" }, { date: "2024-03-11" }, { currency: "INR" }, { id: "b1" }])(
  "invalid ratio, day, price, identity or currency is blocked %j", changes => {
    expect(() => recordAction(bought, { ...split, ...changes }, null, day)).toThrow();
  });

test("another action with a different ID cannot repeat a split on the same day", () => {
  const adjusted = recordAction(bought, split);
  expect(() => recordAction(adjusted, { ...split, id: "repeat" })).toThrow(/already recorded/);
  expect(() => recordAction(adjusted, { ...split, count: "5" })).toThrow(/different details/);
});

test("buys include fees and partial sales consume oldest lots before newer shares", () => {
  const added = trade(bought, { id: "b2", quantity: "2", price: "20", fee: "1" });
  const sold = trade(added, { ...sale, quantity: "3" });
  expect(stockHistory(sold).activity.at(-1)).toMatchObject({ grossMinor: 4500, basis: 3575, gain: 900 });
  expect(sold).toMatchObject({ shares: 1.5, avgPrice: 20.5, invested: 30.75, cmp: 10, value: 15, pnl: -15.75 });
  expect(bought).toMatchObject({ shares: 2.5, invested: 25.5, value: 25 });
  const updated = repriceStock(sold, "22");
  expect(updated).toMatchObject({ value: 33, priceSource: "manual", pnl: 2.25 });
  expect(stockHistory(updated).realized).toBe(900);
  expect(valueWealth([updated], [], "USD", day)).toMatchObject({ gain: 2.25, totalAssets: 33 });
});

test("rounding carries across partial sales, a closed position keeps its history and can reopen", () => {
  let stock = trade(null, { quantity: "3", price: "0.3333", fee: "" });
  for (const id of ["s1", "s2", "s3"]) {
    stock = trade(stock, { ...sale, id, price: "0.30", fee: "0" });
  }
  expect(stockHistory(stock).activity.slice(1).map(item => item.basis)).toEqual([33, 34, 33]);
  expect(stockHistory(stock).realized).toBe(-10);
  expect(stock).toMatchObject({ shares: 0, value: 0, invested: 0, avgPrice: null });
  const reopened = trade(stock, { id: "b2", date: day });
  expect(reopened).toMatchObject({ shares: 2.5, invested: 25.5 });
  expect(stockHistory(reopened).realized).toBe(-10);
});

test("an opening lot uses the recorded INR cost, preserves provenance and never invents prior gains", () => {
  const stock = Object.freeze({ id: 7, name: "Old", typeId: "stocks", shares: 2, invested: 21, avgPrice: 9,
    cmp: 14, value: 28, symbol: "TEST", holdingImport: { account: "Broker" } });
  const sold = trade(stock, { ...sale, currency: "INR" });
  expect(sold.trades[0]).toEqual({ kind: "opening", currency: "INR", quantity: "2", costMinor: 2100 });
  expect(sold).toMatchObject({ id: 7, shares: 1, invested: 10.5, value: 14, symbol: "TEST", holdingImport: stock.holdingImport });
  expect(stockHistory(sold).realized).toBe(425);
  expect(stockHistory({ ...stock, invested: null }).cost).toBe(1800);
  expect(() => stockHistory({ ...stock, invested: null, avgPrice: null })).toThrow(/purchase cost/);
});

test("an 18-place fractional remainder and a fully allocated cost stay precise", () => {
  const tiny = trade(null, { quantity: "1.000000000000000001", price: "0.01", fee: "0" });
  const sold = trade(tiny, sale);
  expect(stockHistory(sold).shares.toFixed()).toBe("0.000000000000000001");
  expect(valueWealth([sold], [], "USD", day).cost).toBe(0);
});

test("large integral quantities or prices survive the backup number checks", () => {
  const large = "10000000000000000";
  const small = "0.0000000000000001";
  expect(trade(null, { quantity: large, price: small, fee: "0" }).shares).toBe(large);
  const tiny = trade(null, { quantity: small, price: large, fee: "0" });
  expect(tiny).toMatchObject({ cmp: large, avgPrice: large, value: 1 });
  expect(stockHistory(tiny).cost).toBe(100);
});

test("retries do not post the same sale twice, and altered IDs or out-of-order dates fail", () => {
  const sold = trade(bought, sale);
  expect(trade(sold, sale)).toBe(sold);
  expect(() => trade(sold, { ...sale, fee: "0.05" })).toThrow(/ID/);
  expect(() => trade(sold, { id: "b2" })).toThrow(/date/);
  expect(() => trade({ ...sold, shares: 9 }, { id: "b2", date: day })).toThrow(/reconciliation/);
});

test.each([{ quantity: "2.500000000000000001" }, { quantity: "-1" }, { fee: "0.001" },
  { fee: "-1" }, { price: "0" }, { price: "9999999999999" }, { date: "2024-02-30" },
  { date: "2024-03-11" }, { currency: "INR" }, { currency: "EUR" }, { id: "" }, { kind: "split" }])(
  "invalid sale cannot change the position %j", fields => {
    expect(() => trade(bought, { ...sale, ...fields })).toThrow();
    expect(bought.trades).toHaveLength(1);
  });
