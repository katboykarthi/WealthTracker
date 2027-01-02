import { act } from "react";
import { createRoot } from "react-dom/client";
import { RecordBrowser, recordSorts } from "./Records";

jest.mock("./records.css", () => ({}));
jest.mock("./checkbox.css", () => ({}));
jest.mock("./controls.css", () => ({}));
jest.mock("./chips.css", () => ({}));
jest.mock("./choice-menu.css", () => ({}));
jest.mock("./finance.css", () => ({}));
jest.mock("./financial-row.css", () => ({}));
jest.mock("./modal.css", () => ({}));
jest.mock("../motion/motion.css", () => ({}));
jest.mock("../Icon", () => () => null);

const sample = [
  { id: 1, name: "Alpha Equity Fund", type: "mf", value: 300, imported: true },
  { id: 2, name: "Beta Equity Stock", type: "stock", value: 500, imported: false },
  { id: 3, name: "Gamma Deposit", type: "fd", value: 100, imported: true },
];
const columns = [
  { label: "Name", render: row => row.name },
  { label: "Value", numeric: true, render: row => String(row.value) },
];
const sorts = recordSorts(row => row.value);
const filter = {
  label: "Type",
  options: [
    { id: "mf", label: "Mutual Fund" },
    { id: "stock", label: "Stock" },
    { id: "fd", label: "Deposit" },
  ],
  value: row => row.type,
};
const quickFilters = [
  { id: "imported", label: "Imported", matches: row => row.imported },
];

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
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function renderBrowser() {
  act(() => {
    root.render(
      <RecordBrowser records={sample} label="assets" sorts={sorts}
        filter={filter} quickFilters={quickFilters} columns={columns} />
    );
  });
}

test("retains search terms on Enter, intersects with quick filter and category, and restores focus on removal/clear", () => {
  renderBrowser();
  const search = container.querySelector('input[type="search"]');
  expect(container.querySelectorAll("tbody tr")).toHaveLength(3);

  setInput(search, "equity");
  act(() => {
    search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  });
  expect(search.value).toBe("");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  expect(container.querySelector('.wt-browser > [role="status"]').textContent).toContain("Showing 2 of 3.");

  const importedChip = [...container.querySelectorAll(".wt-chips button")]
    .find(button => button.textContent === "Imported");
  act(() => importedChip.click());
  expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
  expect(container.querySelector("tbody th").textContent).toBe("Alpha Equity Fund");

  const select = container.querySelector("select");
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
    setter.call(select, "fd");
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.querySelector("table")).toBeNull();
  expect(container.querySelector(".wt-empty").textContent).toContain("No matches");

  const removeTerm = container.querySelector('button[aria-label="Remove search term equity"]');
  act(() => removeTerm.click());
  expect(document.activeElement).toBe(search);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
  expect(container.querySelector("tbody th").textContent).toBe("Gamma Deposit");

  const clear = [...container.querySelectorAll(".wt-chips button")]
    .find(button => button.textContent === "Clear filters");
  act(() => clear.click());
  expect(document.activeElement).toBe(search);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
  expect(select.value).toBe("all");
});

test("ignores Enter while IME composition is active", () => {
  renderBrowser();
  const search = container.querySelector('input[type="search"]');
  setInput(search, "beta");
  const composing = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true });
  act(() => search.dispatchEvent(composing));
  expect(composing.defaultPrevented).toBe(false);
  expect(search.value).toBe("beta");
  expect(container.querySelector('button[aria-label="Remove search term beta"]')).toBeNull();
});

test("compactFilters collapses search and filters until toggled and matches getSearchText", () => {
  act(() => {
    root.render(
      <RecordBrowser
        records={sample}
        label="transactions"
        sorts={sorts}
        filter={filter}
        compactFilters
        toolbarTitle="Transactions"
        getSearchText={row => row.id === 1 ? "Swiggy" : ""}
        columns={columns}
      />
    );
  });

  expect(container.querySelector('input[type="search"]')).toBeNull();
  expect(container.querySelector(".wt-filters")).toBeNull();

  const searchToggle = container.querySelector('button[aria-label="Search transactions"]');
  act(() => searchToggle.click());
  const search = container.querySelector('input[type="search"]');
  expect(search).not.toBeNull();

  setInput(search, "swiggy");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
  expect(container.querySelector("tbody th").textContent).toBe("Alpha Equity Fund");

  const filterToggle = container.querySelector('button[aria-label="Filter and sort transactions"]');
  act(() => filterToggle.click());
  expect(container.querySelector("select")).not.toBeNull();
});
