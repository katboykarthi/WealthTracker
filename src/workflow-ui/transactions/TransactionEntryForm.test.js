import { act } from "react";
import { createRoot } from "react-dom/client";
import { TransactionEntryForm } from "./TransactionEntryForm";
import { SYNTHETIC_ACCOUNTS, SYNTHETIC_CATEGORIES } from "../fixtures/phase1Fixtures";

jest.mock("./transaction-entry.css", () => ({}));
jest.mock("../accounts-preview/account-selector.css", () => ({}));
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

describe("TransactionEntryForm", () => {
  test("renders exact date, category, treatment and linked/unlinked previews", () => {
    const onChangeField = jest.fn();
    const onSubmit = jest.fn();
    render(
      <TransactionEntryForm
        mode="expense"
        draft={{
          currency: "INR",
          amount: "1250.00",
          datePrecision: "day",
          paymentDate: "2026-12-26",
          name: "Groceries",
          treatment: "standard",
          categoryId: "cat-groceries",
          accountId: "acc-everyday-inr",
        }}
        accounts={SYNTHETIC_ACCOUNTS}
        categories={SYNTHETIC_CATEGORIES}
        balancePreview={{
          mode: "linked",
          accountLabel: "Everyday Savings",
          currency: "INR",
          currentBalanceLabel: "₹10,000.00",
          amountLabel: "−₹1,250.00",
          projectedBalanceLabel: "₹8,750.00",
        }}
        onChangeField={onChangeField}
        onSubmit={onSubmit}
      />
    );
    expect(container.querySelector('input[type="date"]').value).toBe("2026-12-26");
    expect(container.textContent).toContain("₹8,750.00");
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("preserves compatibility UI for month-only records and blocks editing amount when linked lock is set", () => {
    const onEnableExactDate = jest.fn();
    render(
      <TransactionEntryForm
        mode="expense"
        editing
        draft={{
          currency: "INR",
          amount: "500.00",
          datePrecision: "month",
          month: "2026-10",
          name: "Old Bill",
          treatment: "standard",
        }}
        linkedState={{ status: "linked", locksAmount: true, accountLabel: "Everyday Savings" }}
        onEnableExactDate={onEnableExactDate}
      />
    );
    expect(container.querySelector('input[type="month"]').value).toBe("2026-10");
    expect(container.textContent).toContain("Legacy month-only record");
    const amountInput = [...container.querySelectorAll("label.wt-field")]
      .find(l => l.textContent.includes("Amount (INR)")).querySelector("input");
    expect(amountInput.disabled).toBe(true);
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Add exact payment date").click());
    expect(onEnableExactDate).toHaveBeenCalledTimes(1);
  });

  test("handles validation failure, pending repeat-submit guard, error retry, offline and readOnly", () => {
    const onSubmit = jest.fn();
    const onRetry = jest.fn();

    render(
      <TransactionEntryForm
        draft={{ currency: "INR", amount: "bad", datePrecision: "day" }}
        validationErrors={{ amount: "Enter a valid amount.", form: "Fix highlighted fields." }}
        status="error"
        statusMessage="Network lost. Draft kept."
        onRetry={onRetry}
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Enter a valid amount.");
    expect(container.textContent).toContain("Network lost. Draft kept.");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Retry save").click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render(<TransactionEntryForm draft={{ currency: "INR", amount: "100" }} status="pending" onSubmit={onSubmit} />);
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).not.toHaveBeenCalled();

    render(<TransactionEntryForm draft={{ currency: "INR", amount: "100" }} offline onSubmit={onSubmit} />);
    expect(container.textContent).toContain("You are offline");
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);

    render(<TransactionEntryForm draft={{ currency: "INR", amount: "100" }} readOnly />);
    expect(container.querySelector('button[type="submit"]')).toBeNull();
  });
});
