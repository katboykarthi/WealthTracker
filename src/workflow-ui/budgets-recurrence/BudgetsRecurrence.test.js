import { act } from "react";
import { createRoot } from "react-dom/client";
import { CategoryBudgetPanel } from "./CategoryBudgetPanel";
import { RecurringSchedulePanel } from "./RecurringSchedulePanel";
import { P2_BUDGET_DRILLDOWN, P2_BUDGET_OVERALL, P2_CATEGORY_BUDGETS, P2_RECURRING } from "../fixtures/phase2Fixtures";

jest.mock("./budgets-recurrence.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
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

describe("Budgets and recurrence UI", () => {
  test("CategoryBudgetPanel renders over/near/within/unset statuses and contributing entry drilldown", () => {
    const onOpen = jest.fn();
    render(
      <CategoryBudgetPanel
        monthLabel="December 2026"
        currency="INR"
        overall={P2_BUDGET_OVERALL}
        categoryBudgets={P2_CATEGORY_BUDGETS}
        drilldown={P2_BUDGET_DRILLDOWN}
        onOpenDrilldown={onOpen}
      />
    );
    expect(container.textContent).toContain("Over limit");
    expect(container.textContent).toContain("Near limit");
    expect(container.textContent).toContain("Within limit");
    expect(container.textContent).toContain("No limit");
    expect(container.textContent).toContain("Returned produce credit");
    const viewBtn = [...container.querySelectorAll("button")].find(b => b.textContent.includes("14 entries"));
    act(() => viewBtn.click());
    expect(onOpen).toHaveBeenCalledWith("cat-groceries");
  });

  test("RecurringSchedulePanel separates pending due items from posted/stopped templates", () => {
    const onConfirm = jest.fn();
    const onSkip = jest.fn();
    render(<RecurringSchedulePanel items={P2_RECURRING} onConfirmPost={onConfirm} onSkipOccurrence={onSkip} />);
    expect(container.querySelector('[aria-label="Pending recurring occurrences"]').textContent).toContain("Home fiber broadband");
    expect(container.querySelector('[aria-label="Posted and inactive templates"]').textContent).toContain("Sample Employer Payroll");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Confirm & post")).click());
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Skip").click());
    expect(onConfirm).toHaveBeenCalledWith("rec-1");
    expect(onSkip).toHaveBeenCalledWith("rec-1");

    // Overdue & upcoming items appear in actionable section with actions.
    render(
      <RecurringSchedulePanel
        items={[
          { id: "o1", name: "Overdue Bill", direction: "expense", status: "overdue", amountLabel: "₹500.00" },
          { id: "u1", name: "Upcoming Rent", direction: "expense", status: "upcoming", amountLabel: "₹15,000.00" },
        ]}
        pendingItemId="o1"
        onConfirmPost={onConfirm}
      />
    );
    const pendingRegion = container.querySelector('[aria-label="Pending recurring occurrences"]');
    expect(pendingRegion.textContent).toContain("Overdue Bill");
    expect(pendingRegion.textContent).toContain("Upcoming Rent");
    expect(pendingRegion.querySelector('button[aria-busy="true"]').disabled).toBe(true);
  });
});
