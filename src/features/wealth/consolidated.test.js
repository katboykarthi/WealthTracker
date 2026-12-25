import { consolidatedWealth } from "./consolidated";
import { valueWealth } from "./valuation";

const day = "2026-03-31";
const quote = { rate: "82.5", date: "2026-03-30", source: "Example bank" };
const usd = value => ({ value, currency: "USD" });
function report(assets, loans = [], fx = quote) {
  return consolidatedWealth(valueWealth(assets, loans, "INR", day).holdings, loans, fx, day);
}

test("legacy rupees count once, other currencies stay excluded and no quote means no estimate", () => {
  const assets = [{ value: "82.50" }, usd(3), { value: 99, currency: "EUR" }];
  const loans = [{ principal: "1.00" }, usd(4), { currency: "GBP" }];
  const native = report(assets, loans, null);
  expect(native).toMatchObject({
    inr: { assets: 8250, debts: 100, net: 8150 },
    usd: { assets: 300, debts: 400, net: -100 }, excluded: 2,
  });
  expect(native.combined).toBeUndefined();
  expect(report(assets, loans)).toEqual({ ...native, combined: [
    { currency: "INR", assets: 33000, debts: 33100, net: -100 },
    { currency: "USD", assets: 400, debts: 401, net: -1 },
  ] });
});

test("gain compares the same covered assets at a constant rate, excluding debt and unknown costs", () => {
  const holdings = [{ value: 50, invested: 100 }, { ...usd(2), invested: 1 }, usd(20),
    { currency: "EUR", value: 100, invested: 10 }];
  expect(report(holdings, [usd(90)]).performance).toEqual({
    covered: 2, total: 3, cost: 18250, value: 21500, gain: 3250,
  });
  expect(report(holdings, [], null).performance).toBeUndefined();
});

test("round each foreign subtotal once and subtract converted liabilities", () => {
  const result = report([usd("0.01"), usd("0.01")], [usd("0.01")]);
  expect(result.combined[0]).toEqual({ currency: "INR", assets: 165, debts: 83, net: 82 });
  expect(result.combined[1].net).toBe(1);
});

test("both conversion directions retain the last decimal of the quote", () => {
  const assets = [{ value: "0.01" }, usd("0.01")];
  const convert = rate => report(assets, [], { ...quote, rate }).combined;
  expect(convert("82.499999999999999999")[0].assets).toBe(83);
  expect(convert("82.5")[0].assets).toBe(84);
  expect(convert("2.000000000000000001")[1].assets).toBe(1);
  expect(convert("2")[1].assets).toBe(2);
});

test("USD deposits use the projected balance, with no change to the recorded value", () => {
  const fd = Object.freeze({ ...usd(10000), typeId: "fd", principal: 10000,
    startDate: "2025-01-31", tenureMonths: 12, rate: 8 });
  const result = report([fd]);
  expect(result.usd).toMatchObject({ estimatedCount: 1, assets: 1082432 });
  expect(result.combined[0].net).toBe(89300640);
  expect(fd.value).toBe(10000);
});

test.each([{ rate: "0" }, { rate: "1e2" }, { rate: "-1" }, { rate: "1.0000000000000000001" },
  { date: "2026-04-01" }, { date: "2026-02-29" }, { source: " " }, { source: "X".repeat(81) }])(
  "rejects invalid manual quotes %j", fields => {
    const result = report([], [usd(1)], { ...quote, ...fields });
    expect(result.error).toBeTruthy();
    expect(result.combined).toBeUndefined();
    expect(result.usd.net).toBe(-100);
  });

test("incomplete assets, invalid debts and unsafe conversions suppress both estimates", () => {
  for (const result of [report([usd(null)]), report([usd(1)], [{ value: -1 }]),
    report([{ value: 1 }], [usd(2)], { ...quote, rate: "0.000000000000000001" }),
    consolidatedWealth([{ currency: "INR", amountMinor: Number.MAX_SAFE_INTEGER },
      { currency: "USD", amountMinor: 1 }], [], quote, day)]) {
    expect(result.error).toBeTruthy();
    expect(result.combined).toBeUndefined();
  }
});
