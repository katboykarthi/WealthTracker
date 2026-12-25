import { act } from "react";
import { createRoot } from "react-dom/client";
import { Meter } from "./Finance";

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
