import { act } from "react";
import { createRoot } from "react-dom/client";
import { BankStatementUploadPanel } from "./BankStatementUploadPanel";
import { ImportRowReviewList } from "./ImportRowReviewList";
import { ImportHistoryPanel, ImportUndoConfirmDialog } from "./ImportHistoryPanel";
import { BrokerImportReviewPanel } from "./BrokerImportReviewPanel";
import {
  SYNTHETIC_ACCOUNTS,
  SYNTHETIC_BROKER_ROWS,
  SYNTHETIC_IMPORT_BATCHES,
  SYNTHETIC_IMPORT_ROWS,
} from "../fixtures/phase1Fixtures";

jest.mock("./imports-workflow.css", () => ({}));
jest.mock("../accounts-preview/account-selector.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../features/imports/upload-preview.css", () => ({}));
jest.mock("../../features/imports/mapping-review.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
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

describe("Import & reconciliation UI workflows", () => {
  test("BankStatementUploadPanel displays processing, error retry, preview and reconciliation", () => {
    const onRetryFile = jest.fn();
    render(
      <BankStatementUploadPanel
        accounts={SYNTHETIC_ACCOUNTS}
        destinationAccountId="acc-everyday-inr"
        fileStatus="error"
        fileError="Locked PDF detected."
        onRetryFile={onRetryFile}
        reconciliation={{
          state: "mismatch",
          openingLabel: "₹10,000.00",
          movementsLabel: "+₹500.00",
          calculatedLabel: "₹10,500.00",
          statementLabel: "₹10,200.00",
          differenceLabel: "−₹300.00",
        }}
      />
    );
    expect(container.textContent).toContain("Locked PDF detected.");
    expect(container.textContent).toContain("Difference found");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Try again").click());
    expect(onRetryFile).toHaveBeenCalledTimes(1);
  });

  test("ImportRowReviewList filters duplicate/invalid rows and disables invalid checkboxes", () => {
    const onToggle = jest.fn();
    render(<ImportRowReviewList rows={SYNTHETIC_IMPORT_ROWS} onToggleRow={onToggle} />);
    const invalidFilter = [...container.querySelectorAll("button")].find(b => b.textContent.startsWith("Invalid"));
    act(() => invalidFilter.click());
    const checkbox = container.querySelector('input[type="checkbox"]');
    expect(checkbox.disabled).toBe(true);
    expect(container.textContent).toContain("Missing Dr/Cr direction marker.");

    const dupFilter = [...container.querySelectorAll("button")].find(b => b.textContent.startsWith("Duplicates"));
    act(() => dupFilter.click());
    expect(container.textContent).toContain("Fresh Market Co.");

    render(<ImportRowReviewList rows={[]} />);
    expect(container.textContent).toContain("No rows to review");

    render(<ImportRowReviewList status="loading" rows={[]} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  test("BrokerImportReviewPanel keeps proposed listing input outside Checkbox label", () => {
    const onChangeListing = jest.fn();
    render(
      <BrokerImportReviewPanel
        fileKind="trade_book"
        rows={SYNTHETIC_BROKER_ROWS}
        onChangeListing={onChangeListing}
        onToggleRow={jest.fn()}
      />
    );
    const listingInput = [...container.querySelectorAll("label.wt-field")]
      .find(l => l.textContent.includes("Sample Tech Ltd")).querySelector("input");
    expect(listingInput.closest("label.wt-checkbox")).toBeNull();
    expect(listingInput.value).toBe("NSE:SAMPLETECH");

    render(<BrokerImportReviewPanel fileKind="broker_ledger" rows={SYNTHETIC_BROKER_ROWS} />);
    expect(container.textContent).toContain("Read-only cash ledger");
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  });

  test("ImportHistoryPanel & ImportUndoConfirmDialog show recovery availability and affected goals", () => {
    const onUndo = jest.fn();
    render(<ImportHistoryPanel batches={SYNTHETIC_IMPORT_BATCHES} onRequestUndo={onUndo} />);
    expect(container.textContent).toContain("No undo data");
    const undoBtn = [...container.querySelectorAll("button")].find(b => b.textContent === "Undo import");
    act(() => undoBtn.click());
    expect(onUndo).toHaveBeenCalledWith(SYNTHETIC_IMPORT_BATCHES[0]);

    render(
      <ImportUndoConfirmDialog
        batch={SYNTHETIC_IMPORT_BATCHES[0]}
        linkedPostingsLabel="Reverses 4 account postings."
        affectedGoals={[{ id: "g1", message: "Goal falls back." }]}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    const dialog = document.body.querySelector("dialog");
    expect(dialog.textContent).toContain("Reverses 4 account postings.");
    expect(dialog.textContent).toContain("Goal falls back.");
  });
});
