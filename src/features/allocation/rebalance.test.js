import { getDefaultTargets } from "./targets";
import { rebalance } from "./rebalance";

const defaults = getDefaultTargets();
const targets = { ...Object.fromEntries(Object.keys(defaults).map(id => [id, 0])), stocks: 60, cash: 40 };
const row = (typeId, amountMinor) => ({ typeId, amountMinor, currency: "INR" });

test("existing balances and new contributions reconcile to exact category targets", () => {
  const assets = [row("cash", 8000), row("stocks", 2000)];
  const full = rebalance(assets, "INR", targets, 1000, false);
  expect(full).toMatchObject({ total: 11000, reductions: 3600, additions: 4600,
    rows: [{ id: "stocks", after: 6600, change: 4600 }, { id: "cash", after: 4400, change: -3600 }] });
  expect(rebalance(assets, "INR", targets, 1000, true)).toMatchObject({ reductions: 0, additions: 1000,
    rows: [{ after: 3000, change: 1000 }, { after: 8000, change: 0 }] });
  expect(assets[1].amountMinor).toBe(2000);
});

test("one cent follows the largest shortfall with a stable tie break", () => {
  const usd = [{ currency: "USD", typeId: "gold", amountMinor: 99 }];
  const equal = { ...targets, stocks: 50, cash: 50 };
  expect(rebalance(usd, "USD", equal, 1, true).rows.map(item => item.change)).toEqual([1, 0, 0]);
  expect(rebalance(usd, "USD", equal, 0, false).rows.map(item => item.after)).toEqual([50, 0, 49]);
});

test("rounding never creates money or exceeds a shortfall even at the safe integer boundary", () => {
  for (const amount of [0, 1, 3, 100, 3901, Number.MAX_SAFE_INTEGER - 1001]) {
    for (const cash of [1, 2, 97, 1000]) {
      for (const limit of [true, false]) {
        const plan = rebalance([row("legacy", amount), row("fd", 1)], "INR", defaults, cash, limit);
        expect(plan.rows.reduce((sum, item) => sum + item.after, 0)).toBe(plan.total);
        expect(plan.additions - plan.reductions).toBe(cash);
        expect(plan.rows.every(item => limit ? item.change >= 0 &&
          item.change <= Math.max(0, item.target - item.current) : item.after === item.target)).toBe(true);
      }
    }
  }
});

test("mixed currencies, invalid weights and unsafe balances cannot produce a plan", () => {
  for (const n of [null, 0.1, -1, Number.MAX_SAFE_INTEGER]) {
    expect(rebalance([row("cash", 100)], "INR", targets, n, true)).toBeNull();
    expect(rebalance([row("cash", n)], "INR", targets, 10, false)).toBeNull();
  }
  expect(rebalance([row("stocks", 500)], "USD", targets, 1, false)).toBeNull();
  expect(rebalance([], "INR", { ...targets, cash: 1 }, 1, true)).toBeNull();
});
