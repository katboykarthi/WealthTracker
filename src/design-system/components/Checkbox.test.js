import { act } from "react";
import { createRoot } from "react-dom/client";
import { Checkbox } from "./Checkbox";

jest.mock("./checkbox.css", () => ({}));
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
  return container.querySelector('input[type="checkbox"]');
}

test("sets native indeterminate property for mixed state and clears it when resolved", () => {
  const input = render(<Checkbox label="Select page" checked={false} mixed onChange={() => {}} />);
  expect(input.getAttribute("aria-label")).toBe("Select page");
  expect(input.indeterminate).toBe(true);
  expect(container.querySelector(".wt-check-dash")).not.toBeNull();

  const resolved = render(<Checkbox label="Select page" checked onChange={() => {}} />);
  expect(resolved.indeterminate).toBe(false);
  expect(resolved.checked).toBe(true);
  expect(container.querySelector(".wt-check-dash")).toBeNull();
});

test("supports visible label text, boolean toggle callback and disabled state", () => {
  const onChange = jest.fn();
  const input = render(<Checkbox checked={false} onChange={onChange}>Household expenses</Checkbox>);
  expect(container.querySelector(".wt-check-text").textContent).toBe("Household expenses");
  expect(input.hasAttribute("aria-label")).toBe(false);

  act(() => input.click());
  expect(onChange).toHaveBeenCalledWith(true);

  const disabled = render(<Checkbox checked={false} disabled onChange={onChange}>Unavailable</Checkbox>);
  expect(disabled.disabled).toBe(true);
});
