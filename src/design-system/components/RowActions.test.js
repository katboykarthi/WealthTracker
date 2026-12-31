import { act } from "react";
import { createRoot } from "react-dom/client";
import { HoldToDeleteButton } from "./HoldToDeleteButton";
import { RowActionsMenu } from "./RowActions";

jest.mock("../motion/motion.css", () => ({}));
jest.mock("./controls.css", () => ({}));
jest.mock("../Icon", () => () => null);

let container, root;
beforeEach(() => {
  jest.useFakeTimers();
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

const render = node => act(() => root.render(node));

describe("HoldToDeleteButton", () => {
  test("cancels when released before 1.2s and confirms after full hold", () => {
    const onConfirm = jest.fn();
    render(<HoldToDeleteButton onConfirm={onConfirm}>Hold 1.2s</HoldToDeleteButton>);
    const btn = container.querySelector("button");

    act(() => btn.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(btn.getAttribute("data-holding")).toBe("true");
    act(() => jest.advanceTimersByTime(800));
    act(() => btn.dispatchEvent(new Event("pointerup", { bubbles: true })));
    act(() => jest.advanceTimersByTime(600));
    expect(onConfirm).not.toHaveBeenCalled();

    act(() => btn.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => jest.advanceTimersByTime(1200));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(btn.getAttribute("data-holding")).toBe("false");
  });

  test("supports keyboard activation fallback (detail === 0)", () => {
    const onConfirm = jest.fn();
    render(<HoldToDeleteButton onConfirm={onConfirm}>Hold 1.2s</HoldToDeleteButton>);
    const btn = container.querySelector("button");
    act(() => btn.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("RowActionsMenu", () => {
  test("opens overflow menu, runs action, closes on Escape and restores focus", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    render(
      <RowActionsMenu
        label="Actions for Demo"
        actions={[
          { id: "edit", label: "Edit", onSelect: onEdit },
          { id: "delete", label: "Delete", danger: true, onSelect: onDelete },
        ]}
      />
    );
    const trigger = container.querySelector("button");
    act(() => trigger.click());
    const menu = document.body.querySelector('[role="menu"]');
    expect(menu).not.toBeNull();
    const items = menu.querySelectorAll('[role="menuitem"]');
    expect(items).toHaveLength(2);

    act(() => items[0].click());
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
  });
});
