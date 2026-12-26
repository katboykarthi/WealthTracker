import { act } from "react";
import { createRoot } from "react-dom/client";
import { LoanExpenseReview } from "./LoanExpenseReview";

jest.mock("./debt-history-goals.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

// Exact synthetic example from docs/UI_CONTRACTS.md#loan-expense-review (never used as component defaults).
const SAMPLE_CANDIDATES = [
  {
    id: "row-a",
    name: "Sample Loan Payment",
    date: "2025-03-10",
    amountLabel: "INR 125.00",
    accountLabel: "Everyday Savings · INR",
    reference: "UTR-001",
    disabled: false,
    reason: "",
  },
  {
    id: "row-b",
    name: "Sample Loan Payment",
    date: "2025-03-10",
    amountLabel: "INR 125.00",
    accountLabel: "Reserve Checking · INR",
    reference: "UTR-002",
    disabled: false,
    reason: "",
  },
  {
    id: "row-c",
    name: "Sample Loan Payment",
    date: "2025-03-10",
    amountLabel: "INR 125.00",
    accountLabel: "Everyday Savings · INR",
    reference: "UTR-003",
    disabled: true,
    reason: "Already linked to another loan payment.",
  },
];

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
const btn = label => [...container.querySelectorAll("button")].find(el => el.textContent.trim() === label);

describe("LoanExpenseReview", () => {
  test("never auto-selects, distinguishes same-day duplicate amounts and blocks unavailable rows", () => {
    const onSelect = jest.fn();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    render(
      <LoanExpenseReview
        loanName="Sample Term Loan"
        paymentDate="2025-03-10"
        principalLabel="INR 100.00"
        interestLabel="INR 20.00"
        feeLabel="INR 5.00"
        totalLabel="INR 125.00"
        candidates={SAMPLE_CANDIDATES}
        selectedId=""
        onSelect={onSelect}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(container.textContent).toContain("INR 100.00");
    expect(container.textContent).toContain("INR 20.00");
    expect(container.textContent).toContain("INR 5.00");
    expect(container.textContent).toContain("INR 125.00");
    expect(container.textContent).toContain("UTR-001");
    expect(container.textContent).toContain("UTR-002");
    expect(container.textContent).toContain("Already linked to another loan payment.");

    const radios = [...container.querySelectorAll('input[type="radio"]')];
    expect(radios).toHaveLength(3);
    expect(radios.some(r => r.checked)).toBe(false);
    expect(radios[2].disabled).toBe(true);

    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);

    act(() => radios[1].click());
    expect(onSelect).toHaveBeenCalledWith("row-b");
  });

  test("appends opaque IDs when duplicate lookalikes share identical display metadata", () => {
    render(
      <LoanExpenseReview
        loanName="Sample Term Loan"
        paymentDate="2025-03-10"
        principalLabel="INR 100.00"
        interestLabel="INR 20.00"
        feeLabel="INR 5.00"
        totalLabel="INR 125.00"
        candidates={[
          { id: "row-a", name: "EMI", date: "2025-03-10", amountLabel: "INR 125.00", accountLabel: "Bank", reference: "", disabled: false },
          { id: "row-b", name: "EMI", date: "2025-03-10", amountLabel: "INR 125.00", accountLabel: "Bank", reference: "", disabled: false },
        ]}
        selectedId="row-a"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    expect(container.textContent).toContain("ID row-a");
    expect(container.textContent).toContain("ID row-b");
    expect(btn("Link selected expense").disabled).toBe(false);
  });

  test("disables confirm for ineligible selection, offline, readOnly, pending and stale; keeps Cancel except pending", () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    const base = {
      loanName: "Sample Term Loan",
      paymentDate: "2025-03-10",
      principalLabel: "INR 100.00",
      interestLabel: "INR 20.00",
      feeLabel: "INR 5.00",
      totalLabel: "INR 125.00",
      candidates: SAMPLE_CANDIDATES,
      selectedId: "row-c", // unavailable
      onCancel,
      onConfirm,
    };

    render(<LoanExpenseReview {...base} />);
    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);

    render(<LoanExpenseReview {...base} selectedId="row-a" offline />);
    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);
    expect(container.textContent).toContain("You are offline");

    render(<LoanExpenseReview {...base} selectedId="row-a" status="stale" statusMessage="Expense list changed." />);
    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);
    expect(container.textContent).toContain("Expense list changed.");

    render(<LoanExpenseReview {...base} selectedId="row-a" status="error" statusMessage="Write rejected." />);
    expect(container.querySelector('[role="alert"]').textContent).toContain("Write rejected.");
    expect(btn("Cancel").disabled).toBe(false);

    render(<LoanExpenseReview {...base} selectedId="row-a" status="pending" />);
    expect(btn("Linking…").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(true);

    render(<LoanExpenseReview {...base} selectedId="row-a" readOnly />);
    expect(btn("Link selected expense")).toBeUndefined();
    expect(btn("Cancel").disabled).toBe(false);
  });

  test("shows honest empty state when no candidates exist and keeps Cancel usable", () => {
    render(
      <LoanExpenseReview
        loanName="Sample Term Loan"
        paymentDate="2025-03-10"
        principalLabel="INR 100.00"
        interestLabel="INR 20.00"
        feeLabel="INR 5.00"
        totalLabel="INR 125.00"
        candidates={[]}
        selectedId=""
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    expect(container.textContent).toContain("No matching expenses found");
    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);
  });

  test("invokes onConfirm, onCancel, clears ineligible selections and restores focus on Clear selection", () => {
    const onSelect = jest.fn();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const base = {
      loanName: "Sample Term Loan",
      paymentDate: "2025-03-10",
      principalLabel: "INR 100.00",
      interestLabel: "INR 20.00",
      feeLabel: "INR 5.00",
      totalLabel: "INR 125.00",
      onSelect,
      onConfirm,
      onCancel,
    };

    render(
      <LoanExpenseReview
        {...base}
        candidates={[
          ...SAMPLE_CANDIDATES,
          null,
          { id: "row-d", date: "2025-03-10", amountLabel: "INR 125.00", disabled: false },
          { id: "row-e", name: "", date: "2025-03-10", amountLabel: "INR 125.00", accountLabel: "", reference: "", disabled: false },
        ]}
        selectedId="row-a"
      />
    );
    expect(container.textContent).toContain("ID row-d");
    expect(container.textContent).toContain("ID row-e");

    act(() => btn("Link selected expense").click());
    expect(onConfirm).toHaveBeenCalledTimes(1);

    act(() => btn("Cancel").click());
    expect(onCancel).toHaveBeenCalledTimes(1);

    act(() => btn("Clear selection").click());
    expect(onSelect).toHaveBeenCalledWith("");
    expect(document.activeElement).toBe(container.querySelector('input[type="radio"]:not(:disabled)'));

    render(<LoanExpenseReview {...base} candidates={SAMPLE_CANDIDATES} selectedId="row-c" />);
    expect(btn("Link selected expense").disabled).toBe(true);
    expect(btn("Clear selection")).toBeDefined();
  });
});
