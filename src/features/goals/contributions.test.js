import { adjustGoal, canAdjust, localDay } from "./contributions";
import { goalProgress } from "./progress";
import { buildReview, resolveReview } from "../sync/reconcile";

const goal = { id: 1, trackBy: "savings", startingAmount: 30, manualCurrent: "0.10", current: 100, target: 1 };
const input = { id: "first", date: "2024-02-29", currency: "INR", amount: "0.20", direction: "add" };
const apply = (row, fields) => adjustGoal(row, { ...input, ...fields }, "2024-03-01");

test.each(["manual", "savings"])("%s records a change once and keeps exact paise across a legacy read", trackBy => {
  const { updated } = apply({ ...goal, trackBy });
  expect(updated).toMatchObject({ current: 0.3, manualCurrent: 0.3, id: 1, startingAmount: 30,
    savingsEvents: [{ id: "first", currency: "INR", date: "2024-02-29", amountMinor: 20, balanceMinor: 30 }] });
  expect(goalProgress(updated, []).current).toBe(0.3);
  expect(apply(updated).error).toBeTruthy();
  const next = apply(updated, { id: "second", amount: "0.30", direction: "withdraw" }).updated;
  expect(next.savingsEvents[1]).toMatchObject({ amountMinor: -30, balanceMinor: 0 });
  expect(goalProgress(next, []).current).toBe(0);
  expect(updated.savingsEvents).toHaveLength(1);
  expect(goal.savingsEvents).toBeUndefined();
});

test.each([{ amount: "1.005" }, { amount: "-1" }, { amount: "" }, { amount: "0" }, { amount: 0.2 },
  { direction: "withdraw" }, { direction: "credit" }, { date: "2024-02-30" }, { date: "2024-03-02" },
  { date: "2024-02-29T01:00:00Z" }, { currency: "USD" }, { id: "" }])("rejects an invalid change %j",
  patch => expect(apply(goal, patch).error).toBeTruthy());

test.each([{ trackBy: "asset" }, { currency: "EUR" }, { manualCurrent: 999999999999 },
  { manualCurrent: [3] }, { savingsEvents: [null] }, { savingsEvents: {} }])("protects an incompatible goal %j",
  patch => expect(apply({ ...goal, ...patch }).error).toBeTruthy());

test("a direct correction is the next starting balance, even when a contribution predates it", () => {
  const first = apply(goal).updated;
  const corrected = { ...first, manualCurrent: 1.2 };
  const next = apply(corrected, { date: "2024-02-03", id: "late" }).updated;
  expect(goalProgress(next, [])).toMatchObject({ current: 1.4, percent: 100, remaining: 0 });
  expect(next.savingsEvents[0].balanceMinor).toBe(30);
  expect(canAdjust({ ...next, trackBy: "asset" }, "INR")).toBe(false);
  expect(localDay(new Date(2024, 1, 29, 23, 59))).toBe("2024-02-29");
});

test("competing contributions require an explicit version, leaving assets and cash flow alone", () => {
  const base = { goals: [goal], assets: [], incomes: [], expenses: [] };
  const local = { ...base, goals: [apply(goal).updated] };
  const cloud = { ...base, goals: [apply(goal, { id: "other", amount: "0.01" }).updated] };
  const review = buildReview(base, local, cloud);
  expect(review.choices).toHaveLength(1);
  expect(() => resolveReview(review, new Map())).toThrow();
  const { patch } = resolveReview(review, new Map([[review.choices[0].key, "cloud"]]));
  expect(patch.goals).toEqual(cloud.goals);
  expect(patch.assets).toEqual([]);
  expect(patch.incomes).toBeUndefined();
  expect(patch.expenses).toBeUndefined();
});
