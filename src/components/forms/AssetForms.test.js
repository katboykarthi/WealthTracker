import { act } from "react";
import { createRoot } from "react-dom/client";
import { AddAssetForm } from "./AssetForms";

jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);
jest.mock("../../features/wealth/AutomaticPrices", () => ({
  useStockPrefill: (_listing, _currency, change) => ({ status: "", change }),
}));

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
  container = null;
  root = null;
});

function setInput(input, value) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function keyDown(element, key) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => element.dispatchEvent(event));
  return event;
}

test("StocksForm exposes combobox/listbox ARIA and supports Arrow, Enter and Escape navigation", () => {
  const onSave = jest.fn();
  const onCancel = jest.fn();
  act(() => root.render(<AddAssetForm typeId="stocks" onSave={onSave} onCancel={onCancel} />));

  const input = container.querySelector('input[role="combobox"]');
  expect(input.getAttribute("aria-expanded")).toBe("false");
  act(() => input.focus());
  setInput(input, "inf");

  expect(input.getAttribute("aria-expanded")).toBe("true");
  const listbox = container.querySelector('[role="listbox"]');
  expect(input.getAttribute("aria-controls")).toBe(listbox.id);
  const options = [...listbox.querySelectorAll('[role="option"]')];
  expect(options.length).toBeGreaterThan(0);

  keyDown(input, "ArrowDown");
  expect(input.getAttribute("aria-activedescendant")).toBe(options[0].id);
  expect(options[0].getAttribute("aria-selected")).toBe("true");

  const esc = keyDown(input, "Escape");
  expect(esc.defaultPrevented).toBe(true);
  expect(input.getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector('[role="listbox"]')).toBeNull();

  act(() => input.blur());
  act(() => input.focus());
  expect(input.getAttribute("aria-expanded")).toBe("true");
  const reopenedOptions = [...container.querySelectorAll('[role="option"]')];
  keyDown(input, "ArrowUp");
  expect(input.getAttribute("aria-activedescendant")).toBe(reopenedOptions[reopenedOptions.length - 1].id);
  keyDown(input, "ArrowDown");
  expect(input.getAttribute("aria-activedescendant")).toBe(reopenedOptions[0].id);

  const ctrlDown = new KeyboardEvent("keydown", { key: "ArrowDown", ctrlKey: true, bubbles: true, cancelable: true });
  act(() => input.dispatchEvent(ctrlDown));
  expect(ctrlDown.defaultPrevented).toBe(false);

  const enter = keyDown(input, "Enter");
  expect(enter.defaultPrevented).toBe(true);
  expect(onSave).not.toHaveBeenCalled();
  expect(input.getAttribute("aria-expanded")).toBe("false");
  expect(input.value.length).toBeGreaterThan(3);
});
