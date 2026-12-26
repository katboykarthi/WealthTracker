import { act } from "react";
import { createRoot } from "react-dom/client";
import { LoanPaymentMatchPanel } from "./LoanPaymentMatchPanel";
import { HistoricalSnapshotBackfillForm } from "./HistoricalSnapshotBackfillForm";
import { HealthAndGoalAssumptionsPanel } from "./HealthAndGoalAssumptionsPanel";
import { P2_DEBTS, P2_GOALS, P2_HEALTH, P2_RECEIVABLES } from "../fixtures/phase2Fixtures";

jest.mock("./debt-history-goals.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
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

describe("Debt, backfill, health and goals UI", () => {
  test("LoanPaymentMatchPanel keeps debts owed and money lent distinct", () => {
    const onMatch = jest.fn();
    const onRepay = jest.fn();
    render(<LoanPaymentMatchPanel debts={P2_DEBTS} receivables={P2_RECEIVABLES} onMatchPayment={onMatch} onRecordRepayment={onRepay} />);
    expect(container.querySelector('[aria-label="Debts owed"]').textContent).toContain("Home Mortgage Loan");
    expect(container.querySelector('[aria-label="Money lent"]').textContent).toContain("Family bridge loan");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Match statement payment").click());
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Record repayment").click());
    expect(onMatch).toHaveBeenCalledWith("debt-1");
    expect(onRepay).toHaveBeenCalledWith("rcv-1");
  });

  test("HistoricalSnapshotBackfillForm disables liabilities input when unknown and displays same-day warning", () => {
    const onSubmit = jest.fn();
    render(
      <HistoricalSnapshotBackfillForm
        draft={{ date: "2025-12-31", currency: "INR", assets: "100000", liabilitiesUnknown: true }}
        sameDayWarning="Snapshot already exists on this date."
        netPreviewLabel="₹1,00,000.00"
        onSubmit={onSubmit}
      />
    );
    const liabInput = [...container.querySelectorAll("label.wt-field")]
      .find(l => l.textContent.includes("Total liabilities")).querySelector("input");
    expect(liabInput.disabled).toBe(true);
    expect(container.textContent).toContain("Snapshot already exists on this date.");
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("HealthAndGoalAssumptionsPanel handles insufficient data and goal assumptions", () => {
    render(<HealthAndGoalAssumptionsPanel health={{ sufficient: false, missingReason: "No monthly spend yet." }} goals={P2_GOALS} />);
    expect(container.textContent).toContain("Insufficient data");
    expect(container.textContent).toContain("No monthly spend yet.");
    expect(container.textContent).toContain("Inflation: 6.0% p.a.");

    render(<HealthAndGoalAssumptionsPanel health={P2_HEALTH} goals={[]} />);
    expect(container.textContent).toContain("7.4 months");

    render(<HealthAndGoalAssumptionsPanel health={null} goals={[]} />);
    expect(container.textContent).toContain("No health data or goals yet");

    render(<HealthAndGoalAssumptionsPanel health={P2_HEALTH} goals={P2_GOALS} readOnly onEditGoal={jest.fn()} />);
    expect([...container.querySelectorAll("button")].some(b => b.textContent === "Edit goal")).toBe(false);
  });
});
