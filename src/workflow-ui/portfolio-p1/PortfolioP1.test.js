import { act } from "react";
import { createRoot } from "react-dom/client";
import { HoldingsGroupPanel } from "./HoldingsGroupPanel";
import { BulkSelectionActionBar } from "./BulkSelectionActionBar";
import { DepositAndSipPanel } from "./DepositAndSipPanel";
import { P2_DEPOSITS, P2_HOLDING_GROUPS, P2_SIP_PLAN } from "../fixtures/phase2Fixtures";

jest.mock("./portfolio-p1.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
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

describe("Portfolio P1 UI", () => {
  test("HoldingsGroupPanel expands source lots and triggers dividend shortcut", () => {
    const onDividend = jest.fn();
    render(<HoldingsGroupPanel groups={P2_HOLDING_GROUPS} onLogDividend={onDividend} />);
    const toggle = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Show 2 lots"));
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("Lot #1 · Atlas India");
    expect(container.textContent).toContain("Stale quote");

    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Log dividend").click());
    expect(onDividend).toHaveBeenCalledWith("hg-1");

    // Singular lot label and omitted lots array safety.
    render(<HoldingsGroupPanel groups={[{ id: "hg-solo", name: "Solo Bond", valuationSource: "manual", valueLabel: "₹1,000.00" }]} />);
    expect(container.textContent).toContain("0 lots");
    expect(container.textContent).not.toContain("undefined");
    expect(container.textContent).toContain("Show 0 lots");
  });

  test("BulkSelectionActionBar shows blocked counts and protected items in confirmation modal", () => {
    render(
      <BulkSelectionActionBar
        selectedCount={2}
        blockedCount={1}
        onBulkDelete={jest.fn()}
        confirmDialog={{
          title: "Delete selected?",
          description: "Review protected holdings.",
          destructive: true,
          blocksAll: false,
          blockedCount: 1,
          blockedItems: [{ id: "h1", label: "Demo Stock", reason: "Linked to goal." }],
          onConfirm: jest.fn(),
          onCancel: jest.fn(),
        }}
      />
    );
    expect(container.textContent).toContain("1 blocked");
    expect(document.body.querySelector("dialog").textContent).toContain("Linked to goal.");
  });

  test("DepositAndSipPanel separates estimated maturity and planned SIP from actual payments", () => {
    render(<DepositAndSipPanel deposits={P2_DEPOSITS} sipPlan={P2_SIP_PLAN} />);
    expect(container.textContent).toContain("Nov 26 · Missed");
    expect(container.textContent).toContain("Planned only");
    expect(container.textContent).toContain("Paid separately");
  });
});
