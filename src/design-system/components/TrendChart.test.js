import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import TrendChart, { computeYAxis, formatCompactMonthTick } from "./TrendChart";

let mockPrivacyBlur = false;
const mockComposedProps = jest.fn();

jest.mock("../theme/ThemeProvider", () => ({
  useTheme: () => ({ privacyBlur: mockPrivacyBlur }),
}));
jest.mock("../motion/useDrawOnce", () => ({
  useDrawOnce: () => false,
}));
jest.mock("recharts", () => {
  const actual = jest.requireActual("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 240 }}>{children}</div>,
    ComposedChart: props => {
      mockComposedProps(props);
      return <svg data-testid="composed-chart" data-a11y={String(props.accessibilityLayer)}>{props.children}</svg>;
    },
    CartesianGrid: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
    Bar: () => null,
    Line: () => null,
  };
});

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

  test("anchors domain minimum at zero when anchorZero is enabled for non-negative bars", () => {
    const bars = computeYAxis(
      [{ income: 25000, expense: 2400, net: 22600 }],
      ["income", "expense", "net"],
      "INR",
      { anchorZero: true }
    );
    expect(bars.domain[0]).toBe(0);
    const negative = computeYAxis(
      [{ income: 1000, expense: 2500, net: -1500 }],
      ["income", "expense", "net"],
      "INR",
      { anchorZero: true }
    );
    expect(negative.domain[0]).toBeLessThan(0);
  });

  test("uses rounded nice-step intervals for Y-axis ticks", () => {
    const axis = computeYAxis(
      [{ income: 189000, expense: 42000, net: 147000 }],
      ["income", "expense", "net"],
      "INR",
      { anchorZero: true }
    );
    expect(axis.domain).toEqual([0, 200000]);
    expect(axis.ticks).toEqual([0, 50000, 100000, 150000, 200000]);
  });
});

describe("TrendChart accessibility", () => {
  beforeEach(() => {
    mockPrivacyBlur = false;
  });

  test("exposes region landmark, title, desc, and accessibilityLayer when unmasked", () => {
    render(
      <TrendChart
        data={[{ chartKey: "2026-01", chartTick: "Jan", value: 10000 }]}
        currency="INR"
        label="Net worth history"
      />
    );
    expect(screen.getByRole("region", { name: "Net worth history" })).toBeInTheDocument();
    const chart = screen.getByTestId("composed-chart");
    expect(chart).toHaveAttribute("data-a11y", "true");
    expect(chart.querySelector("title")?.textContent).toBe("Net worth history");
    expect(chart.querySelector("desc")?.textContent).toBe("Net worth history");
  });

  test("disables accessibilityLayer and masks chart title/desc during privacy blur", () => {
    mockPrivacyBlur = true;
    render(
      <TrendChart
        data={[{ chartKey: "2026-01", chartTick: "Jan", value: 10000 }]}
        currency="INR"
        label="Net worth history"
      />
    );
    expect(screen.getByRole("region", { name: "Chart amounts hidden while privacy blur is active." })).toBeInTheDocument();
    const chart = screen.getByTestId("composed-chart");
    expect(chart).toHaveAttribute("data-a11y", "false");
    expect(chart.querySelector("title")?.textContent).toBe("Chart hidden");
  });
});

describe("formatCompactMonthTick", () => {
  test("shortens month-year labels for narrow X-axis spacing", () => {
    expect(formatCompactMonthTick("Jul 2025")).toBe("Jul '25");
    expect(formatCompactMonthTick("November 2025")).toBe("Nov '25");
    expect(formatCompactMonthTick("2026-06")).toBe("Jun '26");
    expect(formatCompactMonthTick("Q1")).toBe("Q1");
  });
});
