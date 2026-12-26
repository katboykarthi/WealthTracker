import { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountListPanel } from "./AccountListPanel";
import { AccountEditorForm } from "./AccountEditorForm";
import { AccountDetailPanel } from "./AccountDetailPanel";
import { BalanceAdjustmentDialog } from "./BalanceAdjustmentDialog";
import { SYNTHETIC_ACCOUNTS, SYNTHETIC_CURRENCY_TOTALS, SYNTHETIC_HISTORY } from "../fixtures/phase1Fixtures";

jest.mock("./account-management.css", () => ({}));
jest.mock("../accounts-preview/account-selector.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/chips.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.querySelectorAll("dialog").forEach(el => el.remove());
  container.remove();
});

const render = node => act(() => root.render(node));

describe("Account management UI", () => {
  test("AccountListPanel groups active/archived, toggles archive filter and exposes contextual actions", () => {
    const onSelect = jest.fn();
    const onArchive = jest.fn();
    render(
      <AccountListPanel
        accounts={SYNTHETIC_ACCOUNTS}
        currencyTotals={SYNTHETIC_CURRENCY_TOTALS}
        selectedId="acc-everyday-inr"
        onSelectAccount={onSelect}
        onArchiveToggle={onArchive}
      />
    );
    expect(container.textContent).toContain("Active accounts (5)");
    expect(container.textContent).toContain("Archived accounts (1)");
    expect(container.textContent).toContain("₹99,99,99,999.99");
    expect(container.textContent).toContain("−₹12,450.75");

    const filterChip = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Show archived"));
    act(() => filterChip.click());
    expect(container.textContent).not.toContain("Archived accounts (1)");

    render(<AccountListPanel accounts={[]} state="ready" onCreateAccount={jest.fn()} />);
    expect(container.textContent).toContain("Start with an opening balance");
  });

  test("AccountEditorForm locks opening balance/date/currency when editing and guards pending submit", () => {
    const onSubmit = jest.fn();
    render(
      <AccountEditorForm
        editing
        draft={{ name: "Everyday", type: "savings", currency: "USD", openingBalance: "500.00", balanceDate: "2026-01-01" }}
        fieldErrors={{ name: "Duplicate name." }}
        onSubmit={onSubmit}
      />
    );
    const selects = [...container.querySelectorAll("select")];
    expect(selects.find(s => s.value === "USD").disabled).toBe(true);
    expect(container.textContent).toContain("Duplicate name.");
    expect(container.querySelector('input[type="password"]')).toBeNull();

    render(<AccountEditorForm status="pending" onSubmit={onSubmit} />);
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);
  });

  test("AccountDetailPanel filters history, displays link conflict warning and reverse callback", () => {
    const onReverse = jest.fn();
    render(
      <AccountDetailPanel
        account={SYNTHETIC_ACCOUNTS[0]}
        history={SYNTHETIC_HISTORY}
        onReverseEntry={onReverse}
      />
    );
    expect(container.textContent).toContain("The linked expense amount changed after posting");
    const reversedChip = [...container.querySelectorAll("button")].find(b => b.textContent === "Reversed");
    act(() => reversedChip.click());
    expect(container.querySelectorAll('ul[aria-label="Account ledger entries"] > li')).toHaveLength(1);
    expect(container.textContent).toContain("Canceled store order");

    const allChip = [...container.querySelectorAll("button")].find(b => b.textContent === "All");
    act(() => allChip.click());
    const reverseBtn = [...container.querySelectorAll("button")].find(b => b.textContent === "Reverse entry");
    act(() => reverseBtn.click());
    expect(onReverse).toHaveBeenCalledWith("evt-1");
  });

  test("BalanceAdjustmentDialog renders inside modal with preview and pending lock", () => {
    const onConfirm = jest.fn();
    render(
      <BalanceAdjustmentDialog
        account={SYNTHETIC_ACCOUNTS[0]}
        draft={{ amount: "-100", date: "2026-12-26", reason: "Fee" }}
        balancePreview={{
          mode: "linked",
          accountLabel: "Everyday Savings",
          currency: "INR",
          currentBalanceLabel: "₹84,520.50",
          amountLabel: "−₹100.00",
          projectedBalanceLabel: "₹84,420.50",
        }}
        status="pending"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );
    const dialog = document.body.querySelector("dialog");
    expect(dialog.textContent).toContain("₹84,420.50");
    expect(dialog.querySelector('button[type="submit"]').disabled).toBe(true);
  });
});
