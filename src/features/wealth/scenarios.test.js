import { estimateScenario, scenarios } from "./scenarios";

const base = { principal: "1200", end: "1320", monthly: "100", withdrawal: "100", rate: "0", inflation: "0", years: "1" };
const estimate = (id, overrides = {}) => estimateScenario(id, "INR", { ...base, ...overrides });

test.each([
  ["growth", { rate: "10" }, "INR 1320.00"], ["cagr", {}, "10.00%"],
  ["cagr", { end: "600" }, "-50.00%"], ["sip", {}, "INR 1200.00"],
  ["loan", {}, "INR 100.00"], ["deposit", { rate: "4" }, "INR 1248.72"],
  ["purchasing", { inflation: "20" }, "INR 1000.00"], ["cost", { inflation: "5" }, "INR 1260.00"],
  ["retirement", { years: "2", inflation: "10" }, "INR 2520.00"],
  ["withdrawal", {}, "INR 0.00"], ["withdrawal", { principal: "500" }, "6"],
  ["xirr", { flows: "2023-01-01, -100; 2024-01-01, 110" }, "10.00%"],
])("%s computes a standalone estimate", (id, changes, expected) => {
  expect(estimate(id, changes).result).toMatchObject({ state: "estimate", headlineValue: expected });
});

test("invalid inputs and ambiguous or overflowing results do not produce estimates", () => {
  for (const id of Object.keys(scenarios)) expect(estimateScenario(id, "USD", {}).errors).toBeDefined();
  for (const patch of [{ rate: "-1" }, { rate: "1e2" }, { principal: "1.001" }, { years: "0" }]) {
    expect(estimate("growth", patch).errors).toBeDefined();
  }
  expect(estimate("growth", { years: "99", rate: "100" }).result.state).toBe("no_solution");
  expect(estimate("xirr", { flows: "2023-02-29,-5;2024-03-01,10" }).errors.flows).toBeTruthy();
  expect(estimate("xirr", { flows: "2023-01-01,5;2024-01-01,10" }).result.state).toBe("no_solution");
});
