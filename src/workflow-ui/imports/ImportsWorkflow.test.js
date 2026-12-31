import { act } from "react";
import { createRoot } from "react-dom/client";
import { ImportHistoryPanel, ImportUndoConfirmDialog } from "./ImportHistoryPanel";
import { SYNTHETIC_IMPORT_BATCHES } from "../fixtures/phase1Fixtures";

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
