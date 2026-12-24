import { daysUntil, goalDeadline, goalProgress, linkedAsset } from "./progress";

const goal = { trackBy: "asset", linkedAssetId: "22", target: 400, current: 150, manualCurrent: 0 };
const asset = { id: 22, value: 300 };

test("legacy select strings match numeric asset IDs without altering either record", () => {
  expect(goalProgress(goal, [asset])).toMatchObject({ asset, current: 300, percent: 75, remaining: 100 });
  expect(goal.linkedAssetId).toBe("22");
  expect(asset.id).toBe(22);
});

test("exact IDs take precedence over the compatibility match", () => {
  const other = { id: "22", value: 30 };
  expect(linkedAsset(goal, [asset, other])).toBe(other);
  expect(linkedAsset(goal, [asset, { ...asset }])).toBeNull();
  expect(linkedAsset({ ...goal, linkedAssetId: 0 }, [{ id: 0 }])).toEqual({ id: 0 });
});

test("an ambiguous exact match stays on fallback even with a unique numeric alternative", () => {
  const one = { id: "22", value: 50 };
  const two = { id: "22", value: 60 };
  expect(goalProgress(goal, [one, asset, two])).toMatchObject({ asset: null, current: 0 });
  expect(linkedAsset({ ...goal, linkedAssetId: "undefined" }, [{}])).toBeNull();
  expect(linkedAsset({ ...goal, linkedAssetId: " " }, [{ id: " " }])).toBeNull();
});

test("a missing link keeps an explicit zero fallback and manual savings use their recorded value", () => {
  expect(goalProgress(goal, []).current).toBe(0);
  expect(goalProgress({ ...goal, trackBy: "savings", manualCurrent: null }, [asset]).current).toBe(150);
  expect(goalProgress(goal, [{ ...asset, value: 0 }]).current).toBe(0);
});

test("a foreign or invalid exact match uses the fallback without substituting a different asset", () => {
  for (const row of [{ id: "22", currency: "USD", value: 600 }, { id: "22", value: null }]) {
    expect(goalProgress(goal, [asset, row], "INR")).toMatchObject({ asset: null, current: 0, percent: 0 });
  }
});

test("the bar stops at 100% but the actual amount remains visible", () => {
  expect(goalProgress(goal, [{ ...asset, value: 500 }])).toMatchObject({
    percent: 100, remaining: 0, current: 500, status: "Achieved",
  });
});

test("calendar deadlines respect month ends and the local date", () => {
  const late = new Date(2024, 0, 31, 23, 58);
  expect(goalDeadline(1, late)).toBe("2024-02-29");
  expect(daysUntil("2024-01-31", late)).toBe(0);
  expect(daysUntil("2024-02-01", late)).toBe(1);
  expect(daysUntil("", late)).toBeNull();
});
