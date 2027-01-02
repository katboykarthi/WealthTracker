import { act } from "react";
import { createRoot } from "react-dom/client";
import { Records } from "./Records";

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
const mockAnimateRowCollapse = jest.fn(() => Promise.resolve());
jest.mock("../motion/gsapMotion", () => ({
  animateEmptyStateRise: jest.fn(() => Promise.resolve()),
  animateRowCollapse: (...args) => mockAnimateRowCollapse(...args),
  animateRowEnter: jest.fn(() => Promise.resolve()),
  animateRowReorder: jest.fn(() => Promise.resolve()),
}));

const columns = [
  { label: "Asset", render: row => row.name },
  { label: "Value", numeric: true, render: row => String(row.value) },
];

const rows = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  name: "Holding " + (index + 1),
  value: (index + 1) * 100,
}));

let container, root, showModal, closeModal, scrollIntoView;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  showModal = HTMLDialogElement.prototype.showModal;
  closeModal = HTMLDialogElement.prototype.close;
  scrollIntoView = Element.prototype.scrollIntoView;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  Element.prototype.scrollIntoView = jest.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  HTMLDialogElement.prototype.showModal = showModal;
  HTMLDialogElement.prototype.close = closeModal;
  Element.prototype.scrollIntoView = scrollIntoView;
  container = null;
  root = null;
});

function renderRecords(props) {
  act(() => {
    root.render(<Records rows={rows.slice(0, 2)} label="assets" columns={columns} {...props} />);
  });
  return container.querySelector("table.wt-record-table");
}

test.each([
  [false, false, 0],
  [true, false, 1],
  [false, true, 1],
  [true, true, 2],
])("marks table data-selectable=%p data-editable=%p with %p action cells per row", (selectable, editable, actionCount) => {
  const table = renderRecords({
    onDelete: selectable ? jest.fn() : undefined,
    onEdit: editable ? jest.fn() : undefined,
  });
  expect(table.getAttribute("data-selectable")).toBe(String(selectable));
  expect(table.getAttribute("data-editable")).toBe(String(editable));
  for (const tr of table.querySelectorAll("tbody tr")) {
    expect(tr.querySelectorAll("td.wt-record-action")).toHaveLength(actionCount);
  }
});

test("tracks indeterminate page selection and deletes confirmed records", () => {
  const onDelete = jest.fn();
  renderRecords({ onDelete });

  const selectPage = container.querySelector(".wt-record-status input[type='checkbox']");
  const rowBoxes = [...container.querySelectorAll("tbody input[type='checkbox']")];
  expect(selectPage.checked).toBe(false);
  expect(selectPage.indeterminate).toBe(false);

  act(() => rowBoxes[0].click());
  expect(selectPage.checked).toBe(false);
  expect(selectPage.indeterminate).toBe(true);
  expect(container.querySelector("tbody tr").getAttribute("data-selected")).toBe("true");

  const deleteButton = [...container.querySelectorAll("button")].find(button => button.textContent === "Delete (1)");
  act(() => deleteButton.click());
  const dialog = document.body.querySelector("dialog");
  expect(dialog.open).toBe(true);
  expect(dialog.textContent).toContain("Delete this record?");

  const confirm = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Delete permanently");
  act(() => confirm.click());
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith(1);
  expect(document.body.querySelector("dialog")).toBeNull();
});

test("paginates 10 records per page and updates status range", () => {
  renderRecords({ rows });
  const status = () => container.querySelector('.wt-record-status [role="status"]').textContent;
  const button = text => [...container.querySelectorAll(".wt-pager button")].find(item => item.textContent === text);

  expect(status()).toBe("1–10 of 12");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(10);

  act(() => button("Next").click());
  expect(status()).toBe("11–12 of 12");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(2);

  act(() => button("First").click());
  expect(status()).toBe("1–10 of 12");
});

test("aborts last-row deletion if Cancel is clicked during collapse animation", async () => {
  let resolveCollapse;
  mockAnimateRowCollapse.mockImplementationOnce(() => new Promise(resolve => { resolveCollapse = resolve; }));
  const onDelete = jest.fn();
  act(() => {
    root.render(<Records rows={rows.slice(0, 1)} label="assets" columns={columns} onDelete={onDelete} />);
  });

  act(() => container.querySelector("tbody input[type='checkbox']").click());
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Delete (1)").click());

  const dialog = document.body.querySelector("dialog");
  const confirm = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Delete permanently");
  const cancel = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel");

  act(() => confirm.click());
  expect(confirm.disabled).toBe(true);
  act(() => cancel.click());
  await act(async () => { resolveCollapse(); });

  expect(onDelete).not.toHaveBeenCalled();
  expect(document.body.querySelector("dialog")).toBeNull();
});

test("invokes onDelete only once when Delete permanently is clicked repeatedly during collapse", async () => {
  let resolveCollapse;
  mockAnimateRowCollapse.mockImplementationOnce(() => new Promise(resolve => { resolveCollapse = resolve; }));
  const onDelete = jest.fn();
  act(() => {
    root.render(<Records rows={rows.slice(0, 1)} label="assets" columns={columns} onDelete={onDelete} />);
  });

  act(() => container.querySelector("tbody input[type='checkbox']").click());
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Delete (1)").click());

  const dialog = document.body.querySelector("dialog");
  const confirm = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Delete permanently");

  act(() => {
    confirm.click();
    confirm.click();
  });
  await act(async () => { resolveCollapse(); });

  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith(1);
});

test("keeps failed async deletions pending with inline alert and allows retry", async () => {
  const onDelete = jest.fn()
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce(undefined);
  renderRecords({ onDelete });

  act(() => container.querySelector("tbody input[type='checkbox']").click());
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Delete (1)").click());

  const dialog = document.body.querySelector("dialog");
  const confirm = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Delete permanently");
  await act(async () => { confirm.click(); });

  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(document.body.querySelector("dialog")).not.toBeNull();
  const alert = document.body.querySelector('dialog [role="alert"]');
  expect(alert).not.toBeNull();
  expect(alert.textContent).toContain("Could not delete this record.");

  const retryConfirm = [...document.body.querySelector("dialog").querySelectorAll("button")]
    .find(button => button.textContent === "Delete permanently");
  await act(async () => { retryConfirm.click(); });

  expect(onDelete).toHaveBeenCalledTimes(2);
  expect(document.body.querySelector("dialog")).toBeNull();
});

test("ignores settled async deletion failure if dialog was cancelled", async () => {
  let rejectDelete;
  const onDelete = jest.fn(() => new Promise((_, reject) => { rejectDelete = reject; }));
  renderRecords({ onDelete });

  act(() => container.querySelector("tbody input[type='checkbox']").click());
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Delete (1)").click());

  const dialog = document.body.querySelector("dialog");
  const confirm = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Delete permanently");
  const cancel = [...dialog.querySelectorAll("button")].find(button => button.textContent === "Cancel");

  act(() => confirm.click());
  act(() => cancel.click());
  await act(async () => { rejectDelete(new Error("late failure")); });

  expect(document.body.querySelector("dialog")).toBeNull();
});

test("compactRows hides compact checkboxes until Select mode and opens detail on tap", () => {
  const onOpenDetail = jest.fn();
  const onDelete = jest.fn();
  renderRecords({
    onDelete,
    compactRows: true,
    onOpenDetail,
    renderCompactRow: row => <span>{row.name}</span>,
  });

  const compactList = container.querySelector("ul.wt-compact-list");
  expect(compactList).not.toBeNull();
  expect(compactList.querySelectorAll("input[type='checkbox']")).toHaveLength(0);
  expect(container.querySelector(".wt-compact-select-page input[type='checkbox']")).not.toBeNull();

  act(() => compactList.querySelector(".wt-compact-row-btn").click());
  expect(onOpenDetail).toHaveBeenCalledTimes(1);
  expect(onOpenDetail).toHaveBeenCalledWith(rows[0]);

  const selectBtn = container.querySelector(".wt-compact-select-btn");
  expect(selectBtn.textContent).toBe("Select");
  act(() => selectBtn.click());
  expect(selectBtn.textContent).toBe("Done");
  expect(container.querySelector(".wt-compact-select-page")).toBeNull();
  expect(compactList.querySelectorAll("input[type='checkbox']")).toHaveLength(2);

  act(() => compactList.querySelector(".wt-compact-row-btn").click());
  expect(compactList.querySelector("input[type='checkbox']").checked).toBe(true);
  expect(onOpenDetail).toHaveBeenCalledTimes(1);

  act(() => selectBtn.click());
  expect(selectBtn.textContent).toBe("Select");
  expect(compactList.querySelectorAll("input[type='checkbox']")).toHaveLength(0);
});
