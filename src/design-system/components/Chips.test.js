import { act } from "react";
import { createRoot } from "react-dom/client";
import { FilterChip, InputChip } from "./Chips";

jest.mock("./chips.css", () => ({}));
jest.mock("../Icon", () => () => null);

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

function render(node) {
  act(() => root.render(node));
  return container.querySelector("button");
}

function keyDown(element, key) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => element.dispatchEvent(event));
  return event;
}

test("FilterChip exposes aria-pressed and toggles inverted boolean", () => {
  const onChange = jest.fn();
  let chip = render(<FilterChip label="Imported" selected={false} onChange={onChange} />);
  expect(chip.getAttribute("aria-pressed")).toBe("false");

  act(() => chip.click());
  expect(onChange).toHaveBeenLastCalledWith(true);

  chip = render(<FilterChip label="Imported" selected onChange={onChange} />);
  expect(chip.getAttribute("aria-pressed")).toBe("true");

  act(() => chip.click());
  expect(onChange).toHaveBeenLastCalledWith(false);

  chip = render(<FilterChip label="Unavailable" selected={false} disabled onChange={onChange} />);
  expect(chip.disabled).toBe(true);
});

test("InputChip removes on click, Backspace and Delete while ignoring other keys", () => {
  const onRemove = jest.fn();
  const chip = render(<InputChip label="Equity" removeLabel="Remove search term Equity" onRemove={onRemove} />);
  expect(chip.getAttribute("aria-label")).toBe("Remove search term Equity");

  expect(keyDown(chip, "ArrowLeft").defaultPrevented).toBe(false);
  expect(onRemove).not.toHaveBeenCalled();

  expect(keyDown(chip, "Backspace").defaultPrevented).toBe(true);
  expect(onRemove).toHaveBeenCalledTimes(1);

  expect(keyDown(chip, "Delete").defaultPrevented).toBe(true);
  expect(onRemove).toHaveBeenCalledTimes(2);

  act(() => chip.click());
  expect(onRemove).toHaveBeenCalledTimes(3);
});
