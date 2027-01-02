import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { computeDistributionPercents, SegmentedBar } from "./SegmentedBar";

jest.mock("./segmented-bar.css", () => ({}));

describe("computeDistributionPercents", () => {
  test("sums rounded shares to exactly 100 via largest-remainder rounding", () => {
    const result = computeDistributionPercents([
      { value: 7220 },
      { value: 3149 },
      { value: 1764 },
    ]);
    expect(result).toEqual([
      { pct: 59, label: "59%" },
      { pct: 26, label: "26%" },
      { pct: 15, label: "15%" },
    ]);
    expect(result.reduce((sum, item) => sum + item.pct, 0)).toBe(100);
  });

  test("labels tiny positive slices as <1% instead of 0%", () => {
    const result = computeDistributionPercents([
      { value: 240000 },
      { value: 2450 },
      { value: 850 },
    ]);
    expect(result).toEqual([
      { pct: 99, label: "99%" },
      { pct: 1, label: "1%" },
      { pct: 0, label: "<1%" },
    ]);
    expect(result.reduce((sum, item) => sum + item.pct, 0)).toBe(100);
  });
});

describe("SegmentedBar", () => {
  test("renders accessible region with rounded percentage legend", () => {
    render(
      <SegmentedBar
        label="Spending distribution"
        items={[
          { key: "food", label: "Food", value: 60 },
          { key: "bills", label: "Bills", value: 40 },
        ]}
      />
    );
    expect(screen.getByRole("region", { name: "Spending distribution" })).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("Bills")).toBeInTheDocument();
    expect(screen.getByText("40%")).toBeInTheDocument();
  });

  test("renders largest-remainder percentages and <1% for tiny positive slices", () => {
    render(
      <SegmentedBar
        label="Income distribution"
        items={[
          { key: "salary", label: "Salary", value: 240000 },
          { key: "interest", label: "Interest", value: 2450 },
          { key: "dividend", label: "Dividend", value: 850 },
        ]}
      />
    );
    expect(screen.getByText("99%")).toBeInTheDocument();
    expect(screen.getByText("1%")).toBeInTheDocument();
    expect(screen.getByText("<1%")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  test("supports formatted values instead of percentages", () => {
    render(
      <SegmentedBar
        label="Income distribution"
        showValues
        formatValue={value => `₹${value}`}
        items={[{ key: "salary", label: "Salary", value: 100 }]}
      />
    );
    expect(screen.getByText("₹100")).toBeInTheDocument();
  });

  test("returns null when items are empty or non-positive", () => {
    const { container } = render(
      <SegmentedBar items={[{ key: "zero", label: "Zero", value: 0 }, { key: "nan", label: "Bad", value: NaN }]} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  test("can hide its legend when rendered above a unified breakdown list", () => {
    render(
      <SegmentedBar
        label="Spending distribution"
        showLegend={false}
        items={[{ key: "food", label: "Food", value: 60 }, { key: "bills", label: "Bills", value: 40 }]}
      />
    );
    expect(screen.getByRole("region", { name: "Spending distribution" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
