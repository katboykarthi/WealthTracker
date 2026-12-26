import { act } from "react";
import { createRoot } from "react-dom/client";
import { Wrapped2026 } from "./Wrapped2026";
import { SAMPLE_WRAPPED_2026, SAMPLE_WRAPPED_EMPTY } from "./sampleWrappedData";

jest.mock("./wrapped.css", () => ({}));
jest.mock("../../design-system/components/chips.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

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
}

function keyDown(element, key, extra = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra });
  act(() => element.dispatchEvent(event));
  return event;
}

test("steps across all 7 slides via buttons and keyboard, replays and closes on Escape", () => {
  const onClose = jest.fn();
  render(<Wrapped2026 summary={SAMPLE_WRAPPED_2026} onClose={onClose} />);

  const section = container.querySelector("section.wt-wrapped");
  const status = () => container.querySelector('[role="status"]').textContent;
  expect(status()).toBe("Slide 1 of 7: Cover");
  expect(container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("1");

  act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Start recap").click());
  expect(status()).toBe("Slide 2 of 7: Net worth trajectory");
  expect(container.textContent).toContain("₹16,85,500.00");

  expect(keyDown(section, "ArrowRight", { ctrlKey: true }).defaultPrevented).toBe(false);
  expect(status()).toBe("Slide 2 of 7: Net worth trajectory");

  keyDown(section, "End");
  expect(status()).toBe("Slide 7 of 7: Share-safe summary");
  expect(container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("7");

  act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Replay").click());
  expect(status()).toBe("Slide 1 of 7: Cover");

  keyDown(section, "ArrowRight");
  expect(status()).toBe("Slide 2 of 7: Net worth trajectory");

  keyDown(section, "ArrowLeft");
  expect(status()).toBe("Slide 1 of 7: Cover");

  keyDown(section, "Escape");
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("redacts monetary values when Hide amounts is toggled while keeping percentages and direction", () => {
  render(<Wrapped2026 summary={SAMPLE_WRAPPED_2026} />);
  const section = container.querySelector("section.wt-wrapped");
  const chip = [...container.querySelectorAll("button")].find(b => b.textContent === "Hide amounts");

  keyDown(section, "ArrowRight");
  expect(container.textContent).toContain("₹16,85,500.00");

  act(() => chip.click());
  expect(chip.getAttribute("aria-pressed")).toBe("true");
  expect(container.textContent).not.toContain("₹16,85,500.00");
  expect(container.textContent).toContain("••••");
  expect(container.textContent).toContain("+35.9%");
  expect(container.textContent).toContain("Upward trend");

  // Income vs Expenses slide also masks money
  keyDown(section, "ArrowRight");
  keyDown(section, "ArrowRight");
  expect(container.textContent).not.toContain("₹14,20,000.00");
  expect(container.textContent).toContain("••••");

  // Top categories slide also masks money while keeping share percentages
  keyDown(section, "ArrowRight");
  keyDown(section, "ArrowRight");
  expect(container.querySelector('[role="status"]').textContent).toBe("Slide 6 of 7: Top categories and goals");
  expect(container.textContent).not.toContain("₹3,36,000.00");
  expect(container.textContent).toContain("39%");
  expect(container.textContent).toContain("••••");
});

test("renders honest empty state when insufficient data is available", () => {
  const onClose = jest.fn();
  render(<Wrapped2026 summary={SAMPLE_WRAPPED_EMPTY} onClose={onClose} />);
  expect(container.querySelector(".wt-empty")).not.toBeNull();
  expect(container.textContent).toContain("isn’t ready yet");
  expect(container.querySelector('[role="progressbar"]')).toBeNull();
  act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Back to workspace").click());
  expect(onClose).toHaveBeenCalledTimes(1);
});
