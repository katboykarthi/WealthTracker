import { buildReview, resolveReview } from "./reconcile";

const row = (id, amount, currency) => ({ id, amount, currency });
const old = row(7, 3);
const base = { expenses: [old, row(8, 10)] };
const review = (local, cloud) => buildReview(base, { expenses: local }, { expenses: cloud });

test("independent edits, additions and removals preserve cloud order and untouched metadata", () => {
  const extra = { id: 9, statement: { reference: "A", account: "Example" } };
  const plan = review([row(7, 5), row(8, 10), row(10, 1)], [extra, old]);
  expect(plan.choices).toHaveLength(0);
  expect(plan.automatic).toHaveLength(4);
  const { patch } = resolveReview(plan, new Map());
  expect(patch.expenses).toEqual([extra, row(7, 5), row(10, 1)]);
  expect(patch.expenses[0]).toBe(extra);
  expect(base.expenses[0]).toBe(old);
});

test("identical concurrent additions and deletions are applied exactly once", () => {
  const plan = review([row(3, 6)], [row(3, 6)]);
  expect(plan.choices).toEqual([]);
  expect(plan.automatic).toEqual([]);
  expect(resolveReview(plan, new Map()).patch.expenses).toEqual([row(3, 6)]);
});

test("a concurrent deletion and a concurrent edit each require an explicit whole-record choice", () => {
  const plan = review([row(7, 30)], [row(7, 42), row(8, 11)]);
  expect(plan.choices).toHaveLength(2);
  const [first, second] = plan.choices;
  expect(() => resolveReview(plan, new Map([[first.key, "local"]]))).toThrow();
  expect(() => resolveReview(plan, new Map([[first.key, "cloud"], [second.key, "bad"]]))).toThrow();
  const picks = new Map([[first.key, "local"], [second.key, "cloud"]]);
  expect(resolveReview(plan, picks).patch.expenses).toEqual([row(7, 30), row(8, 11)]);
  picks.set(second.key, "local");
  expect(resolveReview(plan, picks).patch.expenses).toEqual([row(7, 30)]);
  expect(plan.cloud.expenses).toHaveLength(2);
});

test("cash uses typed IDs and currency and preserves interleaved duplicate rows as a set", () => {
  const other = row(7, 12, "USD");
  const text = row("7", 9);
  const saved = { expenses: [old, other, row(7, 4), text] };
  const local = { expenses: [row(7, 6), other, row(7, 4), text] };
  const cloud = { expenses: [old, row(7, 15, "USD"), row(7, 11), text] };
  const plan = buildReview(saved, local, cloud);
  expect(plan.choices).toHaveLength(1);
  expect(plan.choices[0].base).toHaveLength(2);
  const picks = new Map([[plan.choices[0].key, "local"]]);
  expect(resolveReview(plan, picks).patch.expenses).toEqual([row(7, 6), row(7, 15, "USD"), row(7, 4), text]);
});

test("an absent ID never matches by array position", () => {
  const saved = { snapshots: [{ value: 1 }, { value: 2 }] };
  const local = { snapshots: [{ value: 2 }] };
  const cloud = { snapshots: [{ value: 1 }, { value: 4 }] };
  const plan = buildReview(saved, local, cloud);
  expect(plan.choices[0].base).toHaveLength(2);
  expect(resolveReview(plan, new Map([[plan.choices[0].key, "cloud"]])).patch).toEqual(cloud);
});

test("a goal added on another device cannot switch from a deleted asset to a similar ID", () => {
  const saved = { assets: [{ id: 1 }, { id: "1" }], goals: [] };
  const local = { ...saved, assets: [{ id: 1 }] };
  const goal = { id: 3, trackBy: "asset", linkedAssetId: "1", manualCurrent: 7 };
  const cloud = { ...saved, goals: [goal] };
  const plan = buildReview(saved, local, cloud);
  expect(plan.choices).toHaveLength(1);
  const keep = resolveReview(plan, new Map([[plan.choices[0].key, "cloud"]]));
  expect(keep).toEqual({ patch: cloud, detached: [] });
  const result = resolveReview(plan, new Map([[plan.choices[0].key, "local"]]));
  expect(result.detached).toEqual([goal]);
  expect(result.patch).toEqual({ assets: local.assets, goals: [{ ...goal, linkedAssetDeleted: true }] });
  expect(goal.linkedAssetDeleted).toBeUndefined();
});

test("keeping a remotely edited asset can keep the original active goal as well", () => {
  const goal = { id: 3, trackBy: "asset", linkedAssetId: 12 };
  const saved = { assets: [{ id: 12, value: 50 }], goals: [goal] };
  const local = { assets: [], goals: [{ ...goal, linkedAssetDeleted: true }] };
  const cloud = { assets: [{ id: 12, value: 70 }], goals: [goal] };
  const plan = buildReview(saved, local, cloud);
  expect(plan.choices.map(row => row.field)).toEqual(["assets", "goals"]);
  const choices = new Map(plan.choices.map(entry => [entry.key, "cloud"]));
  expect(resolveReview(plan, choices)).toEqual({ patch: cloud, detached: [] });
  choices.set(plan.choices[0].key, "local");
  expect(resolveReview(plan, choices)).toEqual({ patch: local, detached: [goal] });
});
