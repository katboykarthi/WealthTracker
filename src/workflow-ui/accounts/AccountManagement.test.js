import { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountListPanel } from "./AccountListPanel";
import { SYNTHETIC_ACCOUNTS, SYNTHETIC_CURRENCY_TOTALS } from "../fixtures/phase1Fixtures";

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

  test("AccountListPanel paginates large account lists at 25 rows and resets on search", () => {
    const manyAccounts = Array.from({ length: 30 }, (_, index) => ({
      id: `acc-${index + 1}`,
      name: `Account ${String(index + 1).padStart(2, "0")}`,
      group: "Bank",
      type: "Savings",
      currency: "INR",
      archived: false,
      balanceLabel: "₹1,000.00",
      openingLabel: "₹1,000.00",
      openingDate: "2026-01-01",
    }));

    render(<AccountListPanel accounts={manyAccounts} />);
    expect(container.textContent).toContain("Active accounts (30)");
    expect(container.textContent).toContain("Showing 25 of 30 active accounts");
    expect(container.querySelectorAll(".wt-acct-card")).toHaveLength(25);
    expect(container.textContent).toContain("Account 25");
    expect(container.textContent).not.toContain("Account 26");

    const showMore = [...container.querySelectorAll("button")].find(b =>
      b.textContent.includes("Show more active (5 remaining)")
    );
    expect(showMore).toBeTruthy();
    act(() => showMore.click());
    expect(container.querySelectorAll(".wt-acct-card")).toHaveLength(30);
    expect(container.textContent).toContain("Account 30");

    const search = container.querySelector('input[type="search"]');
    const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    act(() => {
      setInputValue.call(search, "Account 0");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.querySelectorAll(".wt-acct-card")).toHaveLength(9);

    act(() => {
      setInputValue.call(search, "");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.querySelectorAll(".wt-acct-card")).toHaveLength(25);
    expect(container.textContent).toContain("Showing 25 of 30 active accounts");
  });
});
