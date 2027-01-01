import { act } from "react";
import { createRoot } from "react-dom/client";
import { FinancialRow } from "./FinancialRow";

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

test("marks values longer than 12 characters with data-long and renders optional detail and tone", () => {
  act(() => {
    root.render(<FinancialRow label="Gain / loss" icon="up" tone="success" value="+₹1,234.56" detail="+4.20%" />);
  });
  let row = container.querySelector(".wt-financial-row");
  expect(row.getAttribute("data-long")).toBe("false");
  expect(row.querySelector(".wt-caption").textContent).toBe("+4.20%");
  expect(row.querySelector("strong.money").style.color).toBe("var(--md-sys-color-success)");
  expect(row.querySelector(".wt-leading").style.background).toBe("var(--md-sys-color-success-container)");

  act(() => {
    root.render(<FinancialRow label="Current value" icon="wallet" value="₹12,34,56,789.00" />);
  });
  row = container.querySelector(".wt-financial-row");
  expect(row.getAttribute("data-long")).toBe("true");
  expect(row.querySelector(".wt-caption")).toBeNull();
  expect(row.querySelector("strong.money").style.color).toBe("var(--md-sys-color-primary)");

  act(() => {
    root.render(<FinancialRow label="Principal" icon="wealth" tone="neutral" value="₹12,000" />);
  });
  row = container.querySelector(".wt-financial-row");
  expect(row.querySelector("strong.money").style.color).toBe("var(--md-sys-color-on-surface)");
  expect(row.querySelector(".wt-leading").style.background).toBe("var(--md-sys-color-surface-container-highest)");
});
