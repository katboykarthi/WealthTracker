import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import InsightsPage from "./Insights";

jest.mock("../../features/money/Activity", () => ({ Activity: () => <div data-testid="activity" /> }));
jest.mock("../../features/money/money-compact.css", () => ({}));
jest.mock("../../design-system/components/segmented-bar.css", () => ({}));
jest.mock("../../design-system/components/records.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/chips.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/choice-menu.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/motion/motion.css", () => ({}));
jest.mock("../../design-system/components/TrendChart", () => function MockTrendChart({ data, height }) {
  return <div data-testid="trend-chart" data-months={data.length} data-height={height} />;
});
jest.mock("../../design-system/Icon", () => () => null);

describe("InsightsPage", () => {
  const cash = {
    currency: "INR",
    units: ["INR"],
    setCurrency: jest.fn(),
    moneyPlan: { categories: [{ id: "food", name: "Food" }] },
    incomes: [
      { id: 1, name: "Monthly salary credited", amount: 60000, date: "2024-01-01", incomeType: "salary" },
      { id: 2, name: "Savings account interest paid", amount: 2450, date: "2026-12-01", incomeType: "interest" },
    ],
    expenses: [
      { id: 3, name: "UPI payment to Swiggy", amount: 500, date: "2024-01-10", categoryId: "food" },
      { id: 4, name: "Amazon Seller Services Pvt Ltd", amount: 1500, date: "2026-12-10" },
    ],
  };

  test("defaults reporting period to All time and includes full historical records", () => {
    render(<InsightsPage cash={cash} />);

    const periodSelect = screen.getByRole("combobox", { name: "Reporting period" });
    expect(periodSelect).toHaveValue("all");

    // Both 2024 and 2026 entries are included (₹62,450.00 - ₹2,000.00 = +₹60,450.00)
    expect(screen.getByText("+₹60,450.00")).toBeInTheDocument();
    expect(screen.getByTestId("trend-chart")).toHaveAttribute("data-months", "2");
    expect(screen.getByTestId("trend-chart")).toHaveAttribute("data-height", "176");
  });

  test("syncs quick chart period selector with Reporting period dropdown and keeps accordions collapsible", () => {
    render(<InsightsPage cash={cash} />);

    const periodSelect = screen.getByRole("combobox", { name: "Reporting period" });
    const monthlyAccordion = screen.getByText("Monthly breakdown").closest("details");
    expect(monthlyAccordion).not.toHaveAttribute("open");

    fireEvent.click(screen.getByRole("radio", { name: "3M" }));
    expect(periodSelect).toHaveValue("3m");

    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(periodSelect).toHaveValue("all");
  });
});
