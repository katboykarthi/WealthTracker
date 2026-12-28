import { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountSelector } from "./AccountSelector";
import { BalancePreviewCard } from "./BalancePreviewCard";
import { SYNTHETIC_ACCOUNTS } from "../fixtures/phase1Fixtures";

jest.mock("./account-selector.css", () => ({}));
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

function setInput(input, value) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("AccountSelector", () => {
  test("searches accounts, navigates via keyboard, blocks archived selection and restores focus on Escape", () => {
    const onChange = jest.fn();
    render(
      <AccountSelector
        label="From account"
        accounts={SYNTHETIC_ACCOUNTS}
        value="acc-everyday-inr"
        allowUnlinked
        showSelectedSummary
        onChange={onChange}
      />
    );

    expect(container.querySelector('[aria-label="Selected account summary"]').textContent).toContain("₹84,520.50");
    const trigger = container.querySelector(".wt-acct-sel-trigger");
    expect(trigger.textContent).toContain("From account");
    expect(trigger.textContent).toContain(SYNTHETIC_ACCOUNTS[0].balanceLabel);
    act(() => trigger.click());

    const combobox = container.querySelector('[role="combobox"]');
    expect(combobox).not.toBeNull();

    setInput(combobox, "No such account");
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    act(() => combobox.dispatchEvent(enter));
    expect(enter.defaultPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    setInput(combobox, "former salary");
    const options = [...container.querySelectorAll('[role="option"]')];
    expect(options).toHaveLength(1);
    expect(options[0].getAttribute("aria-disabled")).toBe("true");
    act(() => combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(onChange).not.toHaveBeenCalled();

    setInput(combobox, "global brokerage");
    act(() => combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    expect(onChange).toHaveBeenCalledWith("acc-usd-broker");
    expect(document.activeElement).toBe(trigger);

    act(() => trigger.click());
    const combobox2 = container.querySelector('[role="combobox"]');
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => combobox2.dispatchEvent(esc));
    expect(esc.defaultPrevented).toBe(true);
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  test("handles empty, loading, error+retry, offline and readOnly states", () => {
    const onCreate = jest.fn();
    const onRetry = jest.fn();

    render(<AccountSelector label="Account" accounts={[]} onCreateAccount={onCreate} />);
    expect(container.textContent).toContain("No accounts yet");
    act(() => container.querySelector("button").click());
    expect(onCreate).toHaveBeenCalledTimes(1);

    render(<AccountSelector label="Account" loading />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();

    render(<AccountSelector label="Account" error="Read failed" onRetry={onRetry} />);
    expect(container.querySelector('[role="alert"]').textContent).toContain("Read failed");
    act(() => container.querySelector("button").click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render(<AccountSelector label="Account" accounts={SYNTHETIC_ACCOUNTS} readOnly />);
    expect(container.querySelector(".wt-acct-sel-trigger").disabled).toBe(true);
    render(<AccountSelector label="Account" accounts={SYNTHETIC_ACCOUNTS} value="deleted-id" />);
    expect(container.textContent).toContain("Account unavailable");
  });
});

describe("BalancePreviewCard", () => {
  test("renders linked preview, negative balance warning, conflict, unlinked, loading and error states", () => {
    render(
      <BalancePreviewCard
        mode="linked"
        accountLabel="Everyday Savings"
        currency="INR"
        currentBalanceLabel="₹100.00"
        amountLabel="−₹125.00"
        projectedBalanceLabel="−₹25.00"
        insufficientBalance
      />
    );
    expect(container.textContent).toContain("−₹25.00");
    expect(container.querySelector('[data-warning="true"]')).not.toBeNull();
    expect(container.textContent).toContain("Negative balance");

    render(
      <BalancePreviewCard
        mode="linked"
        accountLabel="Everyday Savings"
        conflictMessage="Another device updated this balance."
      />
    );
    expect(container.querySelector('[data-error="true"]')).not.toBeNull();
    expect(container.textContent).toContain("Another device updated this balance.");

    render(<BalancePreviewCard mode="unlinked" unlinkedExplanation="Reports only." />);
    expect(container.textContent).toContain("Reports only.");

    render(<BalancePreviewCard loading />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();

    const onRetry = jest.fn();
    render(<BalancePreviewCard error="Preview failed" onRetry={onRetry} />);
    act(() => container.querySelector("button").click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
