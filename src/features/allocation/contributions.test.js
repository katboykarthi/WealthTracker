import { changePlan, emptyPlan, readPlan } from "../money/plan";
import { reviewContributions, validateContributions } from "./contributions";

const holdings = [{ id: 0, name: "Local", currency: "INR" }, { id: "0", name: "Second", currency: "INR" }];
const draft = [{ assetId: 0, amount: "2.15" }, { assetId: "0", amount: "0.01" },
  { assetId: null, name: "Fund", amount: "10" }];

test("typed holdings and custom rows stay separate by currency and survive plan edits", () => {
  const { rows, total } = reviewContributions(draft, "INR", holdings);
  expect(total).toBe(1216);
  expect(rows.map(row => row.name)).toEqual(["Local", "Second", "Fund"]);
  const save = (plan, currency, items) => changePlan(plan, { type: "setContributions", currency, rows: items });
  const local = save(emptyPlan, "INR", rows);
  const foreign = [{ ...rows[2], currency: "USD" }];
  const both = save(local, "USD", foreign);
  const edited = changePlan(both, { type: "create", name: "Food", kind: "expense", id: "food" });
  const remaining = save(edited, "INR", []);
  expect(readPlan(remaining).contributions).toEqual(foreign);
  expect(remaining.categories).toHaveLength(1);
  const cleared = save(remaining, "USD", []);
  expect(cleared).toEqual({ ...emptyPlan, categories: edited.categories });
  expect(remaining.contributions).toEqual(foreign);
  expect(save({ ...emptyPlan, contributions: [] }, "INR", [])).toEqual(emptyPlan);
  expect(save(cleared, "USD", [])).toEqual(cleared);
  expect(emptyPlan).not.toHaveProperty("contributions");
});

test("invalid links, duplicate names and unsafe amounts stop before writing", () => {
  for (const items of [[], [holdings[0], ...holdings], [{ ...holdings[0], currency: "USD" }]]) {
    expect(() => reviewContributions([draft[0]], "INR", items)).toThrow();
  }
  for (const item of [draft[0], { ...draft[2], name: " fund " }, { ...draft[2], name: "" },
    { assetId: null, name: "Other", amount: "0.001" }]) {
    expect(() => reviewContributions([...draft, item], "INR", holdings)).toThrow();
  }
  const row = reviewContributions(draft, "INR", holdings).rows[0];
  expect(() => validateContributions([{ ...row, amountMinor: 0 }])).toThrow();
  expect(() => readPlan({ ...emptyPlan, contributions: [{ ...row, extra: true }] })).toThrow();
});
