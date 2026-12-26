import { act } from "react";
import { createRoot } from "react-dom/client";
import { StatusPill } from "./StatusPill";
import { StateNotice } from "./StateNotice";
import { StateView } from "./StateView";
import { MoneyValue, WorkflowDialogActions } from "./MoneyValue";

jest.mock("./workflow-ui.css", () => ({}));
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
});

const render = node => act(() => root.render(node));

describe("Shared workflow UI primitives", () => {
  test("StatusPill sets live status role only when requested", () => {
    render(<StatusPill label="Pending" tone="info" live />);
    const pill = container.querySelector(".wt-wf-pill");
    expect(pill.getAttribute("role")).toBe("status");
    expect(pill.getAttribute("data-tone")).toBe("info");
    expect(pill.textContent).toBe("Pending");

    render(<StatusPill label="Active" tone="success" />);
    expect(container.querySelector(".wt-wf-pill").getAttribute("role")).toBeNull();
  });

  test("StateNotice handles error alerts, offline status and retry callbacks", () => {
    const onRetry = jest.fn();
    render(<StateNotice tone="error" title="Save failed" message="Draft kept." actionLabel="Retry" onAction={onRetry} />);
    expect(container.querySelector('[role="alert"]').textContent).toContain("Save failed");
    act(() => container.querySelector("button").click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render(<StateNotice tone="offline" title="Offline" message="Read-only." />);
    expect(container.querySelector('[role="status"]').getAttribute("data-tone")).toBe("warning");
  });

  test("StateView distinguishes loading, error, empty, offline and ready", () => {
    const onEmpty = jest.fn();
    const onRetry = jest.fn();

    render(<StateView state="loading" loadingLabel="Fetching records" />);
    expect(container.querySelector('[aria-busy="true"]').getAttribute("aria-label")).toBe("Fetching records");

    render(<StateView state="error" errorMessage="Boom" onRetry={onRetry} />);
    expect(container.querySelector('[role="alert"]').textContent).toContain("Boom");
    act(() => container.querySelector("button").click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render(<StateView state="empty" emptyTitle="No items" emptyActionLabel="Create" onEmptyAction={onEmpty} offline />);
    expect(container.querySelector('[role="status"]').textContent).toContain("Offline");
    expect(container.textContent).toContain("No items");
    act(() => container.querySelector("button").click());
    expect(onEmpty).toHaveBeenCalledTimes(1);

    render(<StateView state="ready"><span>Loaded content</span></StateView>);
    expect(container.textContent).toBe("Loaded content");
  });

  test("MoneyValue preserves explicit strings and falls back to em dash instead of zero", () => {
    render(<MoneyValue value="−₹12,450.75" tone="error" />);
    expect(container.textContent).toBe("−₹12,450.75");
    expect(container.querySelector(".wt-wf-money").getAttribute("dir")).toBe("ltr");

    render(<MoneyValue value="   " />);
    expect(container.textContent).toBe("—");
  });

  test("WorkflowDialogActions prevents repeat submission when pending, offline or readOnly", () => {
    const onConfirm = jest.fn();
    render(<WorkflowDialogActions confirmLabel="Save" pending onConfirm={onConfirm} />);
    const btn = [...container.querySelectorAll("button")].find(b => b.getAttribute("aria-busy") === "true");
    expect(btn.disabled).toBe(true);
    act(() => btn.click());
    expect(onConfirm).not.toHaveBeenCalled();

    render(<WorkflowDialogActions confirmLabel="Save" offline onConfirm={onConfirm} />);
    expect(container.querySelector("button").disabled).toBe(true);

    render(<WorkflowDialogActions confirmLabel="Save" readOnly onConfirm={onConfirm} />);
    expect(container.querySelectorAll("button")).toHaveLength(0);
  });
});
