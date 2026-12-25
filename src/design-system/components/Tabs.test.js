import { act } from "react";
import { createRoot } from "react-dom/client";
import { TabList } from "./Tabs";

jest.mock("./tabs.css", () => ({}));

const sampleTabs = [
  { id: "overview", label: "Overview" },
  { id: "holdings", label: "Holdings" },
  { id: "cashflow", label: "Cash flow" },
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

function renderTabs(props) {
  act(() => {
    root.render(
      <TabList id="sample" panelId="sample-panel" label="Sample views" tabs={sampleTabs} active="overview" onSelect={() => {}} {...props} />
    );
  });
  return container.querySelector('[role="tablist"]');
}

function keyDown(element, key) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => {
    element.dispatchEvent(event);
  });
  return event;
}

test("keeps a single tab stop on the first tab when active does not match any tab", () => {
  const onSelect = jest.fn();
  const list = renderTabs({ active: "missing", onSelect });
  const buttons = [...list.querySelectorAll('[role="tab"]')];

  expect(buttons.map(button => button.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  expect(buttons.map(button => button.getAttribute("aria-selected"))).toEqual(["false", "false", "false"]);

  buttons[0].focus();
  const left = keyDown(buttons[0], "ArrowLeft");
  expect(left.defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(buttons[2]);
  expect(onSelect).toHaveBeenLastCalledWith("cashflow");

  const right = keyDown(buttons[0], "ArrowRight");
  expect(right.defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(buttons[1]);
  expect(onSelect).toHaveBeenLastCalledWith("holdings");
});

test("ignores navigation keys safely when tabs list is empty", () => {
  const onSelect = jest.fn();
  const list = renderTabs({ tabs: [], active: "overview", onSelect });

  expect(list.querySelectorAll('[role="tab"]')).toHaveLength(0);
  for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
    const event = keyDown(list, key);
    expect(event.defaultPrevented).toBe(false);
  }
  expect(onSelect).not.toHaveBeenCalled();
});

test("preserves roving tab stop, wrapping, Home/End and selection click", () => {
  const onSelect = jest.fn();
  const list = renderTabs({ active: "holdings", onSelect });
  const buttons = [...list.querySelectorAll('[role="tab"]')];

  expect(buttons.map(button => button.getAttribute("tabindex"))).toEqual(["-1", "0", "-1"]);
  expect(buttons.map(button => button.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);

  buttons[1].focus();
  keyDown(buttons[1], "ArrowRight");
  expect(document.activeElement).toBe(buttons[2]);
  expect(onSelect).toHaveBeenLastCalledWith("cashflow");

  keyDown(buttons[1], "Home");
  expect(document.activeElement).toBe(buttons[0]);
  expect(onSelect).toHaveBeenLastCalledWith("overview");

  keyDown(buttons[1], "End");
  expect(document.activeElement).toBe(buttons[2]);
  expect(onSelect).toHaveBeenLastCalledWith("cashflow");

  act(() => buttons[0].click());
  expect(onSelect).toHaveBeenLastCalledWith("overview");
});

test("reverses arrow direction in RTL layout", () => {
  const onSelect = jest.fn();
  const list = renderTabs({ active: "overview", onSelect });
  list.style.direction = "rtl";
  const buttons = [...list.querySelectorAll('[role="tab"]')];

  buttons[0].focus();
  keyDown(buttons[0], "ArrowLeft");
  expect(document.activeElement).toBe(buttons[1]);
  expect(onSelect).toHaveBeenLastCalledWith("holdings");

  keyDown(buttons[0], "ArrowRight");
  expect(document.activeElement).toBe(buttons[2]);
  expect(onSelect).toHaveBeenLastCalledWith("cashflow");
});
