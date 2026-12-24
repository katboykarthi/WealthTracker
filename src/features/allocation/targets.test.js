import { categories, getDefaultTargets, redistribute, validTargets } from "./targets";
import { computeGaps, generateInsights, mapAssetsToCategories } from "../../pages/Allocation/allocationHelpers";

const defaults = Object.freeze(getDefaultTargets());

test.each(categories)("every whole target for $label preserves totals without assigning zeros", ({ id }) => {
  for (let value = 0; value <= 100; value++) {
    const draft = redistribute(defaults, id, value);
    expect(validTargets(draft)).toBe(true);
    expect(draft[id]).toBe(value);
    for (const key of Object.keys(defaults).filter(key => !defaults[key] && key !== id)) {
      expect(draft[key]).toBe(0);
    }
  }
});

test("a sole category releases its remaining share deterministically", () => {
  const allGold = redistribute(defaults, "gold", 100);
  expect(redistribute(allGold, "gold", 20)).toMatchObject({ gold: 20, stocks: 80 });
  expect(redistribute(allGold, "stocks", 75)).toMatchObject({ gold: 25, stocks: 75 });
});

test("invalid edits, missing fields, fractional values and extra fields cannot be saved", () => {
  for (const value of [-1, 101, 0.2, NaN, "15", null]) {
    expect(redistribute(defaults, "cash", value)).toBe(defaults);
    expect(validTargets({ ...defaults, cash: value })).toBe(false);
  }
  expect(validTargets({ ...defaults, cash: 6 })).toBe(false);
  expect(validTargets({ ...defaults, legacy: 0 })).toBe(false);
  expect(validTargets({ cash: 100 })).toBe(false);
});

test("empty holdings generate no misleading change amounts or insights", () => {
  const rows = computeGaps(defaults, {}, 0);
  expect(rows.every(row => !row.gapPct && row.actionType === "neutral")).toBe(true);
  expect(generateInsights(rows)).toEqual([]);
});

test("fractional legacy values and previously uncategorized types count once", () => {
  const sums = mapAssetsToCategories([
    { typeId: "gold", value: "15.50" }, { typeId: "gold", value: 2 },
    { typeId: "insurance", value: 12 }, { typeId: "commodities", value: 70.5 },
  ]);
  expect(sums).toMatchObject({ gold: 17.5, insurance: 12, commodities: 70.5, other: 0 });
  const insights = generateInsights(computeGaps(defaults, sums, 100));
  expect(insights.map(item => item.title)).toEqual(["Largest shortfall", "Other Commodities concentration", "Targets without holdings"]);
});
