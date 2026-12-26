import { cashComparison, cashReview } from "./compareCash";
import { valueWealth } from "../wealth/valuation";

const account = Object.freeze({ currency: "INR", balance: 12505 });
const cash = { id: 0, name: "Savings", typeId: "cash", currency: "INR", value: 125.05 };

test("comparison shows each same-currency cash holding once and never revalues it", () => {
  const rows = [cash, { ...cash, id: "0", value: 200 }, { ...cash, id: 2, currency: "USD" },
    { ...cash, id: 3, typeId: "other" }];
  const wealth = valueWealth(rows, [], "INR");
  const before = JSON.stringify(wealth);
  expect(cashComparison(account, wealth.holdings).map(row => row.difference)).toEqual([0, -7495]);
  expect(JSON.stringify(wealth)).toBe(before);
  expect(cashReview(account, wealth.holdings)).toMatchObject({
    assetsTotalLabel: "INR 325.05", requiresReview: false, differenceLabel: "INR \u2212200.00",
  });
  expect(wealth.netWorth).toBe(450.10);
});

test("duplicate or missing identity and unavailable precision never imply a match", () => {
  const rows = [cash, cash, { ...cash, id: undefined }, { ...cash, id: 2, value: null }];
  const { holdings } = valueWealth(rows, [], "INR");
  expect(cashComparison(account, holdings).map(row => row.difference)).toEqual([null, null, null, null]);
  expect(cashReview(account, holdings)).toMatchObject({ requiresReview: true, differenceLabel: "" });
  expect(cashReview(account, [])).toMatchObject({ assets: [], differenceLabel: "" });
  expect(cashReview(account, [{ ...cash, amountMinor: Number.MAX_SAFE_INTEGER },
    { ...cash, id: 2, amountMinor: 1 }])).toMatchObject({ requiresReview: true, differenceLabel: "" });
  expect(cashComparison({ ...account, archived: true }, holdings)).toBeNull();
  expect(cashComparison({ ...account, currency: "JPY" }, holdings)).toBeNull();
  expect(cashComparison({ ...account, currency: "USD" }, holdings)).toEqual([]);
});
