import { act } from "react";
import { createRoot } from "react-dom/client";
import { EmptyState, Meter } from "./Finance";

jest.mock("./finance.css", () => ({}));
jest.mock("./controls.css", () => ({}));
jest.mock("./financial-row.css", () => ({}));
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

test("compact empty states keep the panel's existing heading", () => {
  act(() => root.render(<EmptyState compact>Add assets to populate allocation.</EmptyState>));
  expect(container.querySelector("p").textContent).toBe("Add assets to populate allocation.");
  expect(container.querySelector("h2")).toBeNull();
});

test.each([
  ["25.0", "%", "25.0%", "25"],
  [" 25 ", "%", "25%", "25"],
  [60, "% paid", "60% paid", "60"],
  [120, "%", "120%", "100"],
  [NaN, "%", "—", "0"],
  [Infinity, "%", "—", "0"],
  [undefined, "%", "—", "0"],
  [null, "%", "—", "0"],
  ["", "%", "—", "0"],
  ["NaN", "%", "—", "0"],
  [true, "%", "—", "0"],
])("formats Meter %p cleanly and keeps Progress ARIA finite", (percent, suffix, expectedText, expectedValue) => {
  act(() => {
    root.render(<Meter label="Goal progress" percent={percent} suffix={suffix} />);
  });
  expect(container.querySelector(".wt-meter > span").textContent).toBe(expectedText);
  expect(container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe(expectedValue);
});

test("masks Progress ARIA values when Meter is hidden", () => {
  act(() => {
    root.render(<Meter label="Goal progress" percent={42.5} hidden />);
  });
  const bar = container.querySelector('[role="progressbar"]');
  expect(bar.getAttribute("aria-valuenow")).toBeNull();
  expect(bar.getAttribute("aria-valuetext")).toBe("Hidden");
});
