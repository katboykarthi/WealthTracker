import { act } from "react";
import { createRoot } from "react-dom/client";
import { ChoiceMenu } from "./ChoiceMenu";

jest.mock("./choice-menu.css", () => ({}));
jest.mock("./controls.css", () => ({}));
jest.mock("../Icon", () => () => null);

const options = [
  { id: "high", label: "Highest amount" },
  { id: "disabled", label: "Most recent", disabled: true },
  { id: "low", label: "Lowest amount" },
  { id: "date", label: "Earliest date" },
];

let container, root, showPopover, hidePopover, matches, scrollIntoView;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  showPopover = HTMLElement.prototype.showPopover;
  hidePopover = HTMLElement.prototype.hidePopover;
  matches = HTMLElement.prototype.matches;
  scrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = jest.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  HTMLElement.prototype.showPopover = showPopover;
  HTMLElement.prototype.hidePopover = hidePopover;
  HTMLElement.prototype.matches = matches;
  Element.prototype.scrollIntoView = scrollIntoView;
  container = null;
  root = null;
});

function enablePopover() {
  HTMLElement.prototype.showPopover = function () { this.dataset.popoverOpen = "true"; };
  HTMLElement.prototype.hidePopover = function () { delete this.dataset.popoverOpen; };
  HTMLElement.prototype.matches = function (selector) {
    if (selector === ":popover-open") return Boolean(this.dataset.popoverOpen);
    return matches ? matches.call(this, selector) : false;
  };
}

function renderMenu(props) {
  act(() => {
    root.render(<ChoiceMenu label="Sort by" value="high" options={options} onChange={() => {}} {...props} />);
  });
}

function keyDown(element, key, extra = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra });
  act(() => {
    element.dispatchEvent(event);
  });
  return event;
}

test("falls back to SelectField when native popover is unavailable", () => {
  delete HTMLElement.prototype.showPopover;
  const onChange = jest.fn();
  renderMenu({ onChange });

  const select = container.querySelector("select");
  expect(select).not.toBeNull();
  expect(select.value).toBe("high");
  expect(select.querySelector('option[value="disabled"]').disabled).toBe(true);
});

test("ArrowUp from the menu container focuses the last enabled option", () => {
  enablePopover();
  renderMenu({});

  const trigger = container.querySelector("button.wt-menu-button");
  act(() => trigger.click());
  const menu = container.querySelector('[role="menu"]');
  const enabled = [...menu.querySelectorAll("button:enabled")];

  menu.focus();
  expect(document.activeElement).toBe(menu);
  keyDown(menu, "ArrowUp");
  expect(document.activeElement).toBe(enabled[enabled.length - 1]);
  expect(enabled[enabled.length - 1].textContent).toBe("Earliest date");
});

test("navigates enabled options, supports typeahead, selects, and restores focus on Escape", () => {
  enablePopover();
  const onChange = jest.fn();
  renderMenu({ onChange });

  const trigger = container.querySelector("button.wt-menu-button");
  trigger.focus();
  keyDown(trigger, "ArrowDown");

  const menu = container.querySelector('[role="menu"]');
  const enabled = [...menu.querySelectorAll("button:enabled")];
  expect(document.activeElement).toBe(enabled[0]);

  keyDown(enabled[0], "ArrowDown");
  expect(document.activeElement).toBe(enabled[1]);
  expect(enabled[1].textContent).toBe("Lowest amount");

  keyDown(enabled[1], "e");
  expect(document.activeElement).toBe(enabled[2]);

  keyDown(enabled[2], "Home");
  expect(document.activeElement).toBe(enabled[0]);

  keyDown(enabled[0], "End");
  expect(document.activeElement).toBe(enabled[2]);

  const escape = keyDown(enabled[2], "Escape");
  expect(escape.defaultPrevented).toBe(true);
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);

  act(() => trigger.click());
  const nextEnabled = [...container.querySelectorAll('[role="menu"] button:enabled')];
  act(() => nextEnabled[1].click());
  expect(onChange).toHaveBeenCalledWith("low");
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test("ignores modifier chords and safely handles an open menu whose options become all disabled", () => {
  enablePopover();
  const onChange = jest.fn();
  renderMenu({ onChange });

  const trigger = container.querySelector("button.wt-menu-button");
  act(() => trigger.click());
  const menu = container.querySelector('[role="menu"]');
  const first = menu.querySelector("button:enabled");

  expect(keyDown(first, "ArrowDown", { altKey: true }).defaultPrevented).toBe(false);
  expect(keyDown(first, "Home", { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(keyDown(first, "End", { metaKey: true }).defaultPrevented).toBe(false);
  expect(keyDown(first, "e", { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(document.activeElement).toBe(first);

  renderMenu({
    onChange,
    options: [{ id: "only", label: "Unavailable", disabled: true }],
  });
  expect(container.querySelector('[role="menu"]')).not.toBeNull();
  expect(keyDown(menu, "ArrowDown").defaultPrevented).toBe(false);
  expect(keyDown(menu, "ArrowUp").defaultPrevented).toBe(false);
  expect(onChange).not.toHaveBeenCalled();
});

test("closed trigger ignores modified ArrowDown and ArrowUp chords", () => {
  enablePopover();
  renderMenu({});
  const trigger = container.querySelector("button.wt-menu-button");
  trigger.focus();

  expect(keyDown(trigger, "ArrowDown", { altKey: true }).defaultPrevented).toBe(false);
  expect(keyDown(trigger, "ArrowUp", { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(keyDown(trigger, "ArrowDown", { metaKey: true }).defaultPrevented).toBe(false);
  expect(container.querySelector('[role="menu"]')).toBeNull();
});
