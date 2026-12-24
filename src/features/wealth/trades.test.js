import { recordTrade, repriceStock, stockHistory } from "./trades";
import { valueWealth } from "./valuation";

const day = "2024-03-10";
const first = { id: "b1", date: "2024-03-01", kind: "buy", quantity: "2.5", price: "10", fee: "0.50",
  currency: "USD", name: "Test stock" };
const trade = (stock, fields) => recordTrade(stock, { ...first, ...fields }, day);
const bought = trade(null, {});
const sale = { id: "s1", date: "2024-03-03", kind: "sell", quantity: "1", price: "15", fee: "0.25" };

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
