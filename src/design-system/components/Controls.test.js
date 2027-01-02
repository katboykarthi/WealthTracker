import { act } from "react";
import { createRoot } from "react-dom/client";
import { ActionRow, Button, FileInput, Progress, Switch, TextField } from "./Controls";

jest.mock("./controls.css", () => ({}));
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
  act(() => {
    root.render(node);
  });
}

test("action rows activate without submitting and exact percentages keep their error link", () => {
  const open = jest.fn();
  render(<>
    <ActionRow label="Stocks" description="INR 100" onClick={open} />
    <TextField aria-label="Stocks exact percentage" suffix="%" aria-invalid aria-describedby="hint" />
    <span id="hint">Enter a percentage</span>
  </>);
  const button = container.querySelector("button");
  expect(button.type).toBe("button");
  button.click();
  expect(open).toHaveBeenCalledTimes(1);
  const input = container.querySelector("input");
  expect(input.parentElement.textContent).toBe("%");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toBe("hint");
});

test("the file picker clears its selection and passes the selected files to review", () => {
  const onFiles = jest.fn();
  render(<FileInput aria-label="Import file" accept=".csv" onFiles={onFiles} />);
  const input = container.querySelector('input[type="file"]');
  const file = new File(["synthetic"], "demo.csv");
  Object.defineProperty(input, "files", { value: [file] });
  const reset = jest.spyOn(input, "value", "set");
  act(() => input.dispatchEvent(new Event("change", { bubbles: true })));
  expect(reset).toHaveBeenCalledWith("");
  expect(onFiles).toHaveBeenCalledWith([file]);
});

test("password fields expose the masked input ref and associate validation errors", () => {
  const ref = { current: null };
  render(<TextField label="Session key" type="password" ref={ref} autoComplete="off" error="Check the key" />);
  expect(ref.current.type).toBe("password");
  expect(ref.current.autocomplete).toBe("off");
  expect(ref.current.getAttribute("aria-describedby")).toBe(container.querySelector('[role="alert"]').id);
});

describe("Progress", () => {
  test.each([
    [-10, 0],
    [0, 0],
    [42.5, 42.5],
    [100, 100],
    [150, 100],
    ["60", 60],
    [" 25 ", 25],
    [NaN, 0],
    [Infinity, 0],
    [-Infinity, 0],
    [undefined, 0],
    [null, 0],
    ["", 0],
    ["   ", 0],
    ["abc", 0],
    [true, 0],
    [false, 0],
  ])("normalizes %p to %p with matching ARIA and bar width", (input, expected) => {
    render(<Progress label="Allocation" value={input} />);
    const bar = container.querySelector('[role="progressbar"]');
    expect(bar.getAttribute("aria-label")).toBe("Allocation");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.getAttribute("aria-valuenow")).toBe(String(expected));
    expect(bar.firstElementChild.style.transform).toBe("scaleX(" + expected / 100 + ")");
  });
  test("renders decorative 25/50/75/100 milestone ticks when enabled while keeping bar as first child", () => {
    render(<Progress label="Goal" value={50} milestones />);
    const bar = container.querySelector('[role="progressbar"]');
    expect(bar.getAttribute("data-milestones")).toBe("true");
    expect(bar.firstElementChild.style.transform).toBe("scaleX(0.5)");
    const ticks = bar.querySelector(".wt-progress-ticks");
    expect(ticks.getAttribute("aria-hidden")).toBe("true");
    expect(ticks.querySelectorAll("i")).toHaveLength(4);
  });
});

describe("Switch", () => {
  test("wires labelledby, optional describedby and boolean change handler", () => {
    const onChange = jest.fn();
    render(<Switch label="Use recorded balance" description="Override estimate" checked={false} onChange={onChange} />);
    const input = container.querySelector('input[role="switch"]');
    const title = document.getElementById(input.getAttribute("aria-labelledby"));
    const hint = document.getElementById(input.getAttribute("aria-describedby"));

    expect(title.textContent).toBe("Use recorded balance");
    expect(hint.textContent).toBe("Override estimate");
    expect(input.checked).toBe(false);

    act(() => input.click());
    expect(onChange).toHaveBeenCalledWith(true);

    render(<Switch label="Disabled switch" checked={false} disabled onChange={onChange} />);
    const disabledInput = container.querySelector('input[role="switch"]');
    expect(disabledInput.disabled).toBe(true);
    expect(disabledInput.hasAttribute("aria-describedby")).toBe(false);
  });
});

describe("TextField", () => {
  test("links hint and alert error via aria-describedby and aria-invalid", () => {
    render(<TextField label="Name" hint="Up to 12 characters" value="" onChange={() => {}} />);
    let input = container.querySelector("input");
    let described = document.getElementById(input.getAttribute("aria-describedby"));
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(described.textContent).toBe("Up to 12 characters");
    expect(described.hasAttribute("role")).toBe(false);

    render(<TextField label="Name" hint="Up to 12 characters" error="Too long." value="abcdefghijklm" onChange={() => {}} />);
    input = container.querySelector("input");
    described = document.getElementById(input.getAttribute("aria-describedby"));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(described.textContent).toBe("Too long.");
    expect(described.getAttribute("role")).toBe("alert");
  });

  test("renders decorative valid checkmark only when valid and no error is present", () => {
    render(<TextField label="Symbol" valid value="INFY" onChange={() => {}} />);
    let check = container.querySelector(".wt-field-valid");
    expect(check).not.toBeNull();
    expect(check.getAttribute("aria-hidden")).toBe("true");

    render(<TextField label="Symbol" valid error="Invalid symbol" value="???" onChange={() => {}} />);
    check = container.querySelector(".wt-field-valid");
    expect(check).toBeNull();
  });
});

describe("Button", () => {
  test("supports loading spinner and success check states without delaying clicks", () => {
    const onClick = jest.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    let btn = container.querySelector("button");
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute("aria-busy")).toBe("true");
    expect(btn.querySelector(".wt-btn-spinner")).not.toBeNull();
    act(() => btn.click());
    expect(onClick).not.toHaveBeenCalled();

    render(<Button success onClick={onClick}>Saved</Button>);
    btn = container.querySelector("button");
    expect(btn.disabled).toBe(false);
    expect(btn.getAttribute("data-success")).toBe("true");
    expect(btn.querySelector(".wt-btn-check")).not.toBeNull();
    expect(btn.querySelector(".wt-btn-spinner")).toBeNull();
  });

  test("preserves wt-button when a custom className is passed", () => {
    render(<Button className="wt-compact-select-btn" variant="text">Select</Button>);
    const btn = container.querySelector("button");
    expect(btn.classList.contains("wt-button")).toBe(true);
    expect(btn.classList.contains("wt-compact-select-btn")).toBe(true);
    expect(btn.getAttribute("data-variant")).toBe("text");
  });
});
