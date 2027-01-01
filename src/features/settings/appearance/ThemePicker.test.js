import { act } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "../../../design-system/theme/ThemeProvider";
import ThemePicker from "./ThemePicker";

jest.mock("./appearance.css", () => ({}));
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

function renderPicker(props = {}) {
  act(() => {
    root.render(<ThemeProvider><ThemePicker {...props} /></ThemeProvider>);
  });
}

const getRadio = (dialog, label) => [...dialog.querySelectorAll("label")]
  .find(el => el.textContent.trim() === label)?.querySelector('input[type="radio"]');

test("opens compact non-modal Appearance popover with Background, Color mode, Palette and collapsible Customize & privacy", () => {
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

    const legends = [...dialog.querySelectorAll("legend")].map(el => el.textContent);
    expect(legends).toEqual(["Background", "Color mode", "Palette"]);
    const more = dialog.querySelector("details.wt-appearance-more");
    expect(more).not.toBeNull();
    expect(more.open).toBe(false);
    expect(more.querySelector("summary")?.textContent).toBe("Customize & privacy");
    expect(dialog.textContent).toContain("Pick from an image");
    expect(dialog.textContent).toContain("Use system font");
    expect(dialog.textContent).not.toContain("Hide financial details");
    expect(dialog.querySelector(".wt-preview")).toBeNull();
    expect(dialog.querySelector('input[type="text"]')).toBeNull();

    act(() => {
      [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel").click();
    });
    expect(document.body.querySelector("dialog")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  } finally {
    modalSpy.mockRestore();
  }
});

test("disables unsupported Color mode and Palette controls when Rose-Espresso is selected", () => {
  renderPicker();
  const trigger = container.querySelector('button[aria-label="Open theme settings"]');
  act(() => trigger.click());
  const dialog = document.body.querySelector("dialog");

  const modeFieldset = [...dialog.querySelectorAll("fieldset")].find(f => f.querySelector("legend")?.textContent === "Color mode");
  const paletteFieldset = [...dialog.querySelectorAll("fieldset")].find(f => f.querySelector("legend")?.textContent === "Palette");
  expect(modeFieldset.disabled).toBe(false);
  expect(paletteFieldset.disabled).toBe(false);

  act(() => getRadio(dialog, "Rose-Espresso").click());
  expect(document.documentElement.dataset.backdrop).toBe("rose");
  expect(document.documentElement.style.colorScheme).toBe("light");
  expect(modeFieldset.disabled).toBe(true);
  expect(paletteFieldset.disabled).toBe(true);
  expect([...modeFieldset.querySelectorAll('input[type="radio"]')].every(input => input.disabled)).toBe(true);
  expect([...paletteFieldset.querySelectorAll('input[type="radio"]')].every(input => input.disabled)).toBe(true);
  expect(dialog.textContent).toContain("Not used by Rose-Espresso.");
  expect(dialog.textContent).toContain("Fixed Rose-Espresso palette.");

  act(() => getRadio(dialog, "Market Grid").click());
  expect(modeFieldset.disabled).toBe(false);
  expect(paletteFieldset.disabled).toBe(false);
  expect([...modeFieldset.querySelectorAll('input[type="radio"]')].every(input => !input.disabled)).toBe(true);
});

test("previews, reverts, resets and commits backdrop and theme settings together", () => {
  renderPicker();
  const trigger = container.querySelector('button[aria-label="Open theme settings"]');

  act(() => trigger.click());
  let dialog = document.body.querySelector("dialog");
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");

  act(() => getRadio(dialog, "Market Grid").click());
  expect(document.documentElement.dataset.backdrop).toBe("market-grid");
  expect(localStorage.getItem("wealthtracker.theme.backdrop")).toBeNull();

  // Cancel reverts unsaved backdrop preview.
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel").click());
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");

  // Apply persists Matte M3 and updates background token.
  act(() => trigger.click());
  dialog = document.body.querySelector("dialog");
  act(() => getRadio(dialog, "Matte M3").click());
  act(() => getRadio(dialog, "Lavender").click());
  expect(document.documentElement.dataset.backdrop).toBe("matte");
  expect(document.documentElement.dataset.accent).toBe("lavender");
  expect(document.documentElement.style.getPropertyValue("--md-sys-color-background")).toBe("#121214");
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Apply").click());
  expect(localStorage.getItem("wealthtracker.theme.backdrop")).toBe("matte");
  expect(localStorage.getItem("wealthtracker.theme.accent")).toBe("lavender");

  // Reset returns to defaults and outside click dismisses without saving.
  act(() => trigger.click());
  dialog = document.body.querySelector("dialog");
  act(() => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Reset").click());
  expect(document.documentElement.dataset.backdrop).toBe("pixel-live");
  expect(document.documentElement.dataset.accent).toBe("sage");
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

test("validates and persists customAccent hex, systemFont toggle and Hide financial details", () => {
  const changePrivacy = jest.fn();
  renderPicker({ privacy: { privateView: false, temporary: false, changePrivacy } });
  act(() => container.querySelector('button[aria-label="Open theme settings"]').click());
  const dialog = document.body.querySelector("dialog");

  act(() => getRadio(dialog, "Custom").click());
  const hexInput = dialog.querySelector('input[type="text"]');
  expect(hexInput).not.toBeNull();

  const applyButton = () => [...dialog.querySelectorAll("button")].find(button => button.textContent === "Apply");
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(hexInput, "#12");
    hexInput.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(dialog.textContent).toContain("Enter six hex digits");
  expect(applyButton().disabled).toBe(true);

  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(hexInput, "#1a4f7a");
    hexInput.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(applyButton().disabled).toBe(false);

  const more = dialog.querySelector("details.wt-appearance-more");
  more.open = true;
  const switches = [...more.querySelectorAll('input[type="checkbox"]')];
  expect(switches).toHaveLength(2);
  act(() => {
    switches[0].click(); // Use system font
    switches[1].click(); // Hide financial details
  });

  act(() => applyButton().click());
  expect(localStorage.getItem("wealthtracker.theme.accent")).toBe("custom");
  expect(localStorage.getItem("wealthtracker.theme.customAccent")).toBe("#1a4f7a");
  expect(localStorage.getItem("wealthtracker.theme.systemFont")).toBe("true");
  expect(changePrivacy).toHaveBeenCalledWith(true);
});
