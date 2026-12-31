import { computeYAxis } from "./TrendChart";

describe("computeYAxis", () => {
  test("pads single-value and flat datasets with distinct tick labels", () => {
    const single = computeYAxis([{ value: 123456 }], ["value"], "INR");
    expect(single.domain[0]).toBeLessThan(123456);
    expect(single.domain[1]).toBeGreaterThan(123456);
    const singleLabels = single.ticks.map(single.formatter);
    expect(new Set(singleLabels).size).toBe(singleLabels.length);

    const flatZero = computeYAxis([{ value: 0 }, { value: 0 }], ["value"], "INR");
    expect(flatZero.domain[1]).toBeGreaterThan(0);
    const zeroLabels = flatZero.ticks.map(flatZero.formatter);
    expect(new Set(zeroLabels).size).toBe(zeroLabels.length);
  });

  test("never repeats rounded Y-axis labels for tightly clustered snapshots", () => {
    const close = computeYAxis(
      [{ value: 1234500 }, { value: 1234750 }],
      ["value"],
      "INR"
    );
    const labels = close.ticks.map(close.formatter);
    expect(labels.length).toBeGreaterThan(1);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
