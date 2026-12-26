import { makePlan, monthlySchedule, monthlyValuation, plannedValue, setInstalment, validateMonthlyPlan } from "./monthlyPlans";
import { valueWealth } from "./valuation";
import { priceCandidates, updatePrice } from "./priceUpdates";
import { holdingsBatch, reviewHoldings } from "../imports/holdings";

const input = { name: "Plan", typeId: "fd", currency: "INR", amount: "100", start: "2024-01-31", months: "3", rate: "8" };
const plan = (changes = {}) => ({ ...makePlan(null, { ...input, ...changes }), id: "p" });
const rd = plan();
const sip = plan({ typeId: "mutual_funds", currency: "USD" });
const pay = { date: input.start, amount: "100", units: "2.5", nav: "44" };
const end = "2024-04-30";

test("anchored month ends, missed dates and future payments do not inflate wealth", () => {
  const schedule = monthlySchedule(rd, "2024-02-29");
  expect(schedule.rows.map(row => [row.due, row.status])).toEqual([
    ["2024-01-31", "Missed"], ["2024-02-29", "Due today"], ["2024-03-31", "Upcoming"],
  ]);
  expect(schedule).toMatchObject({ end, missed: 1, next: "2024-02-29" });
  expect(valueWealth([rd, sip], [], "INR", end)).toMatchObject({ netWorth: 0, excluded: 1, estimatedCount: 0 });
  expect(plannedValue(rd)).toEqual({ end, cost: 30000, value: 30399 });
  expect(plannedValue(plan({ rate: "0" })).value).toBe(30000);
  expect(plannedValue(sip).value).toBe(Math.round(10000 * [1, 2, 3].reduce((n, m) => n + 1.08 ** (m / 12), 0)));
});

test("deposit estimates accrue from actual dates with one rounding and stop at maturity", () => {
  const paid = setInstalment(rd, 0, pay);
  expect(paid.value).toBe(100);
  expect(monthlyValuation(paid, input.start).value).toBe(100);
  expect(valueWealth([paid], [], "INR", end)).toMatchObject({ netWorth: 102, gain: 2, cost: 100, estimatedCount: 1 });
  expect(monthlyValuation(paid, "2025-12-31").value).toBe(102);
  expect(monthlyValuation(setInstalment(rd, 0, { ...pay, amount: "0.25" }), end).value).toBe(0.26);
  const late = setInstalment(rd, 0, { ...pay, date: "2024-02-29" });
  expect(monthlyValuation(late, end).value).toBe(101.33);
  const complete = monthlySchedule(rd, end).rows.reduce((asset, row) =>
    setInstalment(asset, row.index, { ...pay, date: row.due }), rd);
  expect(monthlyValuation(complete, end).value).toBe(303.99);
});

test("payment replay and corrections replace a slot and removing it leaves other slots intact", () => {
  const original = setInstalment(rd, 2, { ...pay, date: "2024-04-02" });
  const paid = setInstalment(original, 0, pay);
  expect(setInstalment(paid, 0, pay)).toEqual(paid);
  const fixed = setInstalment(paid, 0, { ...pay, amount: "15.10" });
  expect(fixed.invested).toBe(115.1);
  expect(setInstalment(fixed, 0, null)).toEqual(original);
  expect(paid.invested).toBe(200);
  expect(() => makePlan(paid, { ...input, months: "2" })).toThrow();
  expect(() => makePlan(paid, { ...input, start: "2024-01-01" })).toThrow();
  expect(makePlan(paid, { ...input, months: "4", amount: "120" }).invested).toBe(200);
});

test("SIP preserves exact allotted units and contribution cost through NAV updates", () => {
  const first = setInstalment(sip, 0, { ...pay, units: "2.500000000000000001" });
  const paid = setInstalment(first, 1, { ...pay, date: "2024-02-29", units: "0.5", amount: "18.01" });
  expect(paid).toMatchObject({ units: "3.000000000000000001", invested: 118.01, value: 132 });
  const view = valueWealth([paid], [], "USD");
  const updated = updatePrice(priceCandidates(view.assets)[0], { price: "50" });
  expect(updated).toMatchObject({ invested: 118.01, value: 150, monthlyPlan: paid.monthlyPlan });
  expect(validateMonthlyPlan(updated)).toBe(true);
  expect(setInstalment(updated, 1, null).value).toBe(125);
  expect(priceCandidates(valueWealth([sip], [], "USD").assets)).toEqual([]);
});

test("statement replacements and earlier NAVs cannot overwrite SIP history", () => {
  const fund = plan({ typeId: "mutual_funds", schemeCode: "800" });
  const paid = setInstalment(fund, 0, pay);
  const row = { name: fund.name, typeId: fund.typeId, minor: 1010 };
  expect(reviewHoldings([row], [paid], "Demo", "update")[0].error).toMatch(/instalments/);
  expect(() => holdingsBatch([{ ...row, existing: paid }], "Demo", "angelone", "x")).toThrow();
  const projected = valueWealth([paid], [], "INR").assets[0];
  expect(() => updatePrice(projected, { price: "50", code: "800",
    observation: { priceSource: "mfapi", priceAsOf: "2024-01-30" } })).toThrow(/predates/);
});

test.each([{ currency: "EUR" }, { months: "0" }, { months: "601" }, { months: "1.5" },
  { start: "2024-02-30" }, { start: "9999-12-31" }, { rate: "-1" }, { rate: "101" }, { amount: "1.005" },
  { amount: "999999999999" }])("rejects invalid terms %j", changes => expect(() => plan(changes)).toThrow());

test("rejects invalid payments, duplicate slots and mismatched derived balances", () => {
  for (const change of [{ amount: "0" }, { units: "-1" }, { nav: "0" }, { date: "2024-01-30" },
    { date: "2024-05-01" }, { date: "2024-02-30" }]) {
    expect(() => setInstalment(sip, 0, { ...pay, ...change })).toThrow();
  }
  expect(() => setInstalment(sip, 3, pay)).toThrow();
  expect(() => setInstalment(sip, 0, pay, new Date(2024, 0, 30))).toThrow();
  const paid = setInstalment(rd, 0, pay);
  const entry = paid.monthlyPlan.payments[0];
  expect(() => validateMonthlyPlan({ ...paid, monthlyPlan: { ...paid.monthlyPlan, payments: [entry, entry] } })).toThrow();
  expect(valueWealth([{ ...paid, invested: 0 }], [], "INR", end).netWorth).toBeNull();
});

test("editing a plan preserves paid slots even when earlier instalments were missed", () => {
  const paid = setInstalment(rd, 2, { date: "2024-03-31", amount: "99.75" });
  const edit = changes => makePlan(paid, { ...input, ...changes }, end);
  expect(() => edit({ start: "2024-02-01" })).toThrow(/original start date/);
  expect(() => edit({ months: "2" })).toThrow(/cover every recorded payment/);
  expect(() => edit({ currency: "USD" })).toThrow();
  const extended = edit({ months: "6", amount: "200" });
  expect(extended.monthlyPlan.payments).toEqual([{ index: 2, date: "2024-03-31", amountMinor: 9975 }]);
  expect(extended.monthlyPlan.amountMinor).toBe(20000);
});
