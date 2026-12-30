import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "../../../design-system/theme/ThemeProvider";
import ThemePicker from "./ThemePicker";
import ShellStatus from "../../navigation/ShellStatus";

jest.mock("../../../workflow-ui/specialist-assets/specialist-assets.css", () => ({}));
jest.mock("../../../workflow-ui/shared/workflow-ui.css", () => ({}));
jest.mock("../../../design-system/components/finance.css", () => ({}));
jest.mock("../../../design-system/components/financial-row.css", () => ({}));

jest.mock("./appearance.css", () => ({}));
jest.mock("../../../design-system/components/modal.css", () => ({}));
jest.mock("../../../design-system/components/controls.css", () => ({}));
jest.mock("../../../design-system/Icon", () => () => null);

let container, root, showModal, closeModal;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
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
  localStorage.clear();
  container = null;
  root = null;
});

test("install control consumes the deferred browser prompt once from device help", () => {
  act(() => root.render(<ThemeProvider><ShellStatus><ThemePicker privacy={{ privateView: false }} /></ShellStatus></ThemeProvider>));
  const event = new Event("beforeinstallprompt", { cancelable: true });
  event.prompt = jest.fn();
  act(() => window.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  act(() => container.querySelector('button[aria-label="Open theme settings"]').click());
  const install = () => [...document.querySelectorAll("dialog button")].find(button => button.textContent === "Install app");
  act(() => install().click());
  expect(event.prompt).toHaveBeenCalledTimes(1);
  expect(install()).toBeUndefined();
  act(() => window.dispatchEvent(new Event("appinstalled")));
  expect(document.querySelector("dialog").textContent).toContain("already running as an installed app");
});

function renderPicker() {
  act(() => {
    root.render(<ThemeProvider><ThemePicker /></ThemeProvider>);
  });
}

test("opens non-modal Appearance popover without showModal, validates hex color and disables Apply when invalid", () => {
  const modalSpy = jest.spyOn(HTMLDialogElement.prototype, "showModal");
  try {
    renderPicker();
    const trigger = container.querySelector('button[aria-label="Open theme settings"]');
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    act(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(modalSpy).not.toHaveBeenCalled();
    const dialog = document.body.querySelector("dialog");
    expect(dialog.classList.contains("wt-appearance-popover")).toBe(true);
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("popover")).toBe("manual");
    expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);

    const hexInput = [...dialog.querySelectorAll('input[type="text"]')][0];
    const apply = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Apply");
    expect(apply.disabled).toBe(false);

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(hexInput, "#xyz");
      hexInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(hexInput.getAttribute("aria-invalid")).toBe("true");
    expect(apply.disabled).toBe(true);
    expect(dialog.querySelector('[role="alert"]').textContent).toContain("six hex digits");

    const color = dialog.querySelector('input[aria-label="Custom accent color"]');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(color, "#123456");
      color.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(hexInput.value).toBe("#123456");
    expect(apply.disabled).toBe(false);

    act(() => {
      [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel").click();
    });
    expect(document.body.querySelector("dialog")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  } finally {
    modalSpy.mockRestore();
  }
});

test("previews, reverts, resets and commits backdrop modes synced with theme", () => {
  renderPicker();
  const trigger = container.querySelector('button[aria-label="Open theme settings"]');
  const getRadio = (dialog, label) => [...dialog.querySelectorAll("label")]
    .find(el => el.textContent.trim() === label)?.querySelector('input[type="radio"]');

  act(() => trigger.click());
  let dialog = document.body.querySelector("dialog");
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");

  act(() => getRadio(dialog, "Market Grid").click());
  expect(document.documentElement.dataset.backdrop).toBe("market-grid");
  expect(localStorage.getItem("wealthtracker.theme.backdrop")).toBeNull();

  act(() => getRadio(dialog, "Rose-Espresso").click());
  expect(document.documentElement.dataset.backdrop).toBe("rose");
  expect(document.documentElement.style.colorScheme).toBe("light");

  // Cancel reverts unsaved backdrop preview.
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel").click());
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");

  // Apply persists Matte M3 and updates background token.
  act(() => trigger.click());
  dialog = document.body.querySelector("dialog");
  act(() => getRadio(dialog, "Matte M3").click());
  expect(document.documentElement.dataset.backdrop).toBe("matte");
  expect(document.documentElement.style.getPropertyValue("--md-sys-color-background")).toBe("#121214");
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Apply").click());
  expect(localStorage.getItem("wealthtracker.theme.backdrop")).toBe("matte");

  // Reset returns backdrop to pixel-live and outside click dismisses without saving.
  act(() => trigger.click());
  dialog = document.body.querySelector("dialog");
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Reset").click());
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");
  act(() => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
  expect(document.body.querySelector("dialog")).toBeNull();
  expect(document.documentElement.dataset.backdrop).toBe("matte");
});

test("shows dismissible alert when device storage fails on Apply", () => {
  const spy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw Error("blocked"); });
  try {
    renderPicker();
    act(() => container.querySelector('button[aria-label="Open theme settings"]').click());
    const dialog = document.body.querySelector("dialog");
    const apply = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Apply");
    act(() => apply.click());

    const alert = document.body.querySelector('.wt-storage-alert[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert.parentElement).toBe(document.body);
    expect(alert.textContent).toContain("Device storage unavailable");

    act(() => [...alert.querySelectorAll("button")].find(button => button.textContent === "Dismiss").click());
    expect(document.body.querySelector(".wt-storage-alert")).toBeNull();
  } finally {
    spy.mockRestore();
  }
});
