import { act } from "react";
import { createRoot } from "react-dom/client";
import { Modal } from "./Modal";

jest.mock("./modal.css", () => ({}));
jest.mock("./controls.css", () => ({}));
jest.mock("../Icon", () => () => null);

let container, root, showModal, closeModal;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  showModal = HTMLDialogElement.prototype.showModal;
  closeModal = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  HTMLDialogElement.prototype.showModal = showModal;
  HTMLDialogElement.prototype.close = closeModal;
  container = null;
  root = null;
});

test("renders native modal portal, labels heading, exposes content region and restores trigger focus", () => {
  const trigger = document.createElement("button");
  trigger.textContent = "Open";
  container.appendChild(trigger);
  trigger.focus();

  const onDismiss = jest.fn();
  const mountRoot = document.createElement("div");
  container.appendChild(mountRoot);
  const modalRoot = createRoot(mountRoot);

  try {
    act(() => {
      modalRoot.render(
        <Modal title="Delete record" contentLabel="Records to delete" onDismiss={onDismiss}>
          Item list
        </Modal>
      );
    });

    const dialog = document.body.querySelector("dialog");
    expect(dialog.open).toBe(true);
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")).textContent).toBe("Delete record");
    const region = dialog.querySelector('[role="region"]');
    expect(region.getAttribute("aria-label")).toBe("Records to delete");
    expect(region.getAttribute("tabindex")).toBe("0");

    const cancel = new Event("cancel", { bubbles: false, cancelable: true });
    act(() => dialog.dispatchEvent(cancel));
    expect(cancel.defaultPrevented).toBe(true);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  } finally {
    act(() => modalRoot.unmount());
    mountRoot.remove();
  }
  expect(document.activeElement).toBe(trigger);
});

test("dismisses only on backdrop pointerdown+click and disables close button when locked", () => {
  const onDismiss = jest.fn();
  act(() => {
    root.render(<Modal title="Review" onDismiss={onDismiss}><p>Details</p></Modal>);
  });
  const dialog = document.body.querySelector("dialog");
  const panel = dialog.querySelector(".wt-modal-panel");

  act(() => {
    panel.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(onDismiss).not.toHaveBeenCalled();

  act(() => {
    dialog.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(onDismiss).toHaveBeenCalledTimes(1);

  act(() => {
    root.render(<Modal title="Saving"><p>Pending</p></Modal>);
  });
  const lockedDialog = document.body.querySelector("dialog");
  expect(lockedDialog.querySelector('button[aria-label="Close"]').disabled).toBe(true);
  const cancel = new Event("cancel", { bubbles: false, cancelable: true });
  act(() => lockedDialog.dispatchEvent(cancel));
  expect(cancel.defaultPrevented).toBe(true);
});
