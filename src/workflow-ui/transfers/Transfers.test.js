import { act } from "react";
import { createRoot } from "react-dom/client";
import { TransferForm } from "./TransferForm";
import { TransferHistoryList } from "./TransferHistoryList";
import { TransferActionConfirmDialog } from "./TransferActionConfirmDialog";
import { SYNTHETIC_ACCOUNTS, SYNTHETIC_TRANSFERS } from "../fixtures/phase1Fixtures";

jest.mock("./transfers.css", () => ({}));
jest.mock("../accounts-preview/account-selector.css", () => ({}));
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

describe("Transfer UI workflows", () => {
  test("TransferForm blocks same-account submit and displays FX + dual leg previews", () => {
    const onSubmit = jest.fn();
    render(
      <TransferForm
        accounts={SYNTHETIC_ACCOUNTS}
        draft={{ fromAccountId: "acc-everyday-inr", toAccountId: "acc-everyday-inr", amount: "100" }}
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Choose a different destination account.");
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).not.toHaveBeenCalled();

    render(
      <TransferForm
        accounts={SYNTHETIC_ACCOUNTS}
        draft={{ fromAccountId: "acc-everyday-inr", toAccountId: "acc-usd-broker", amount: "42500", receivedAmount: "500" }}
        sourceCurrency="INR"
        destinationCurrency="USD"
        isCrossCurrency
        fxSummary={{ quotedAmountLabel: "$500.00", differenceLabel: "$0.00", residualLabel: "$0.00" }}
        debitPreview={{ mode: "linked", accountLabel: "Everyday Savings", currentBalanceLabel: "₹84,520.50", amountLabel: "−₹42,500.00", projectedBalanceLabel: "₹42,020.50" }}
        creditPreview={{ mode: "linked", accountLabel: "Global Brokerage Cash", currentBalanceLabel: "$4,250.00", amountLabel: "+$500.00", projectedBalanceLabel: "$4,750.00" }}
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Cross-currency details");
    expect(container.textContent).toContain("₹42,020.50");
    expect(container.textContent).toContain("$4,750.00");
  });

  test("TransferHistoryList renders completed, pending, reversed and invalid states with actions", () => {
    const onCorrect = jest.fn();
    const onReverse = jest.fn();
    render(
      <TransferHistoryList
        transfers={SYNTHETIC_TRANSFERS}
        onCorrectTransfer={onCorrect}
        onReverseTransfer={onReverse}
      />
    );
    expect(container.textContent).toContain("Completed");
    expect(container.textContent).toContain("Pending");
    expect(container.textContent).toContain("Reversed");
    expect(container.textContent).toContain("Invalid");
    expect(container.textContent).toContain("Destination account is archived");

    const correctBtns = [...container.querySelectorAll("button")].filter(b => b.textContent === "Correct");
    act(() => correctBtns[0].click());
    expect(onCorrect).toHaveBeenCalledWith("xfer-1");
  });

  test("TransferActionConfirmDialog compares original vs proposed legs for correction and warns on reversal", () => {
    render(
      <TransferActionConfirmDialog
        action="correct"
        original={SYNTHETIC_TRANSFERS[0]}
        proposed={{ ...SYNTHETIC_TRANSFERS[0], creditAmountLabel: "+$505.00" }}
        reversalDate="2026-12-26"
        onChangeReversalDate={jest.fn()}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    const dialog = document.body.querySelector("dialog");
    expect(dialog.textContent).toContain("Original transfer");
    expect(dialog.textContent).toContain("Corrected transfer");
    expect(dialog.textContent).toContain("+$505.00");

    render(
      <TransferActionConfirmDialog
        action="reverse"
        original={SYNTHETIC_TRANSFERS[0]}
        reversalDate="2026-11-01"
        reversalDateError="Reversal date cannot precede transfer date."
        onChangeReversalDate={jest.fn()}
        status="error"
        statusMessage="Reversal failed."
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    const reverseDialog = document.body.querySelector("dialog");
    expect(reverseDialog.querySelector("h3")).not.toBeNull();
    expect(reverseDialog.textContent).toContain("Reversal date cannot precede transfer date.");
    expect(reverseDialog.textContent).toContain("Both the debit and credit postings will be reversed");
    expect(reverseDialog.textContent).toContain("Reversal failed.");
  });
});
