import { act } from "react";
import { createRoot } from "react-dom/client";
import { QuickActionsBar } from "./QuickActionsBar";
import { UnifiedActivityPanel } from "./UnifiedActivityPanel";
import { SpendingDrilldownPanel } from "./SpendingDrilldownPanel";
import { P2_ACTIVITY_ROWS, P2_BUDGET_DRILLDOWN } from "../fixtures/phase2Fixtures";

jest.mock("./activity-insights.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/chips.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = node => act(() => root.render(node));

describe("Activity, quick actions, and spending drill-down UI", () => {
  test("QuickActionsBar invokes action IDs and hides in readOnly mode", () => {
    const onAction = jest.fn();
    render(<QuickActionsBar onAction={onAction} />);
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Transfer")).click());
    expect(onAction).toHaveBeenCalledWith("transfer");

    render(<QuickActionsBar readOnly onAction={onAction} />);
    expect(container.querySelectorAll("button")).toHaveLength(0);
  });

  test("UnifiedActivityPanel shows filtered totals and distinct no-matches vs empty states", () => {
    const onClear = jest.fn();
    render(
      <UnifiedActivityPanel
        rows={[]}
        totalRecords={3}
        activeChips={[{ id: "c1", label: "Groceries" }]}
        onClearFilters={onClear}
      />
    );
    expect(container.textContent).toContain("No matching rows");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Clear filters").click());
    expect(onClear).toHaveBeenCalledTimes(1);

    render(<UnifiedActivityPanel rows={P2_ACTIVITY_ROWS} totalRecords={3} totals={{ incomeLabel: "₹65,000.00", excludedTransfersLabel: "₹42,500.00" }} />);
    expect(container.textContent).toContain("Transfers excluded");
  });

  test("SpendingDrilldownPanel triggers category drilldown", () => {
    const onSelect = jest.fn();
    render(
      <SpendingDrilldownPanel
        summary={{ totalLabel: "₹12,450.00", recurringLabel: "₹0.00", oneOffLabel: "₹12,450.00" }}
        categories={[{ categoryId: "cat-groceries", categoryName: "Groceries", count: 2, percent: 100, amountLabel: "₹12,450.00" }]}
        selectedCategory={{ categoryId: "cat-groceries", categoryName: "Groceries", totalLabel: "₹12,450.00", rows: P2_BUDGET_DRILLDOWN.entries }}
        onSelectCategory={onSelect}
      />
    );
    expect(container.textContent).toContain("Returned produce credit");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Selected").click());
    expect(onSelect).toHaveBeenCalledWith("cat-groceries");
  });

  test("UnifiedActivityPanel paginates 25 rows incrementally and resets on filter change", () => {
    const manyRows = Array.from({ length: 30 }, (_, i) => ({
      id: `row-${i + 1}`,
      name: `Entry ${i + 1}`,
      dateLabel: "2026-12-01",
      amountLabel: "₹100.00",
    }));
    render(<UnifiedActivityPanel rows={manyRows} totalRecords={30} filters={{ query: "" }} />);
    expect(container.querySelectorAll("article.wt-act-row")).toHaveLength(25);
    expect(container.textContent).toContain("Showing 25 of 30 matching (30 total)");

    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Show more (5 remaining)").click());
    expect(container.querySelectorAll("article.wt-act-row")).toHaveLength(30);

    render(<UnifiedActivityPanel rows={manyRows} totalRecords={30} filters={{ query: "Entry" }} />);
    expect(container.querySelectorAll("article.wt-act-row")).toHaveLength(25);
  });
});
