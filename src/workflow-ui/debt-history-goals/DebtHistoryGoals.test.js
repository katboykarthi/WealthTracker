import { act } from "react";
import { createRoot } from "react-dom/client";
import { HistoricalSnapshotBackfillForm } from "./HistoricalSnapshotBackfillForm";

jest.mock("./debt-history-goals.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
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

describe("Debt, backfill, health and goals UI", () => {
  test("HistoricalSnapshotBackfillForm supports custom submitLabel, required source, unknown liabilities, same-day warning, negative net and stale state", () => {
    const onSubmit = jest.fn();
    render(
      <HistoricalSnapshotBackfillForm
        draft={{ date: "2025-12-31", currency: "INR", assets: "100000", liabilitiesUnknown: true, source: "" }}
        fieldErrors={{ source: "Enter a source for this historical snapshot." }}
        sameDayWarning="Snapshot already exists on this date."
        netPreviewLabel="₹1,00,000.00"
        submitLabel="Review snapshot"
        onSubmit={onSubmit}
      />
    );
    const liabInput = [...container.querySelectorAll("label.wt-field")]
      .find(l => l.textContent.includes("Total liabilities")).querySelector("input");
    expect(liabInput.disabled).toBe(true);
    const sourceInput = [...container.querySelectorAll("label.wt-field")]
      .find(l => l.textContent.includes("Source / note")).querySelector("input");
    expect(sourceInput.required).toBe(true);
    expect(container.textContent).toContain("Enter a source for this historical snapshot.");
    expect(container.textContent).toContain("Snapshot already exists on this date.");
    expect(container.textContent).toContain("Liabilities unknown");
    expect(container.querySelector('button[type="submit"]').textContent).toBe("Review snapshot");
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    // Default submitLabel + negative net indicator + stale state disabling submit.
    render(
      <HistoricalSnapshotBackfillForm
        draft={{ date: "2024-06-30", currency: "INR", assets: "50000", liabilities: "75000", source: "Audit sheet" }}
        netPreviewLabel="−₹25,000.00"
        status="stale"
        statusMessage="History updated on another device."
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Negative net");
    expect(container.textContent).toContain("History updated on another device.");
    expect(container.querySelector('button[type="submit"]').textContent).toBe("Save past snapshot");
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    // Currency-prefixed negative net, empty preview with unknown liabilities, null guards, offline/readOnly/pending/error+retry.
    const onRetry = jest.fn();
    render(
      <HistoricalSnapshotBackfillForm
        draft={{ date: "2024-06-30", currency: "EUR", assets: "100", liabilities: "250", source: "Audit sheet" }}
        currencies={["INR", "USD"]}
        netPreviewLabel="EUR −150.00"
        status="error"
        statusMessage="Save timed out."
        onRetry={onRetry}
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Negative net");
    expect(container.textContent).toContain("Save timed out.");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Retry").click());
    expect(onRetry).toHaveBeenCalledTimes(1);

    render(
      <HistoricalSnapshotBackfillForm
        draft={{ liabilitiesUnknown: true, source: "Statement" }}
        netPreviewLabel=""
        submitLabel=""
        onSubmit={onSubmit}
      />
    );
    expect(container.textContent).toContain("Liabilities unknown");
    expect(container.textContent).toContain("Net worth is left blank when liabilities are unknown.");
    expect(container.querySelector('button[type="submit"]').textContent).toBe("Save past snapshot");

    render(<HistoricalSnapshotBackfillForm draft={null} fieldErrors={null} currencies={null} offline onSubmit={onSubmit} />);
    expect(container.textContent).toContain("Offline");
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);

    render(<HistoricalSnapshotBackfillForm draft={{ source: "Read only" }} status="pending" onSubmit={onSubmit} />);
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);

    render(<HistoricalSnapshotBackfillForm draft={{ source: "Read only" }} readOnly onSubmit={onSubmit} />);
    expect(container.querySelector('button[type="submit"]')).toBeNull();
  });
});
