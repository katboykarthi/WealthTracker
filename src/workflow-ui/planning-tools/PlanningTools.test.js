import { act } from "react";
import { createRoot } from "react-dom/client";
import { BatchActivityReviewPanel } from "./BatchActivityReviewPanel";
import { GeographyExposurePanel } from "./GeographyExposurePanel";
import { ScenarioEstimatePanel } from "./ScenarioEstimatePanel";
import { AssetTypeChooserPanel } from "./AssetTypeChooserPanel";

jest.mock("./planning-tools.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/tabs.css", () => ({}));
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
const btn = label => [...container.querySelectorAll("button")].find(el => el.textContent.trim() === label);

describe("Phase 4 / P2 planning tools UI", () => {
  test("BatchActivityReviewPanel preserves order, blocks duplicate/invalid checkboxes and handles pending/stale/error/offline/readOnly", () => {
    const onToggle = jest.fn();
    const onConfirm = jest.fn();
    const rows = [
      { id: 0, index: 1, kind: "Buy", date: "2025-03-10", instrumentLabel: "Sample Equity", quantityLabel: "2", priceLabel: "INR 100.00", amountLabel: "INR 200.00", currency: "INR", state: "ready", selected: true },
      { id: "r-2", index: 2, kind: "Buy", date: "2025-03-10", instrumentLabel: "Sample Equity", amountLabel: "INR 200.00", state: "duplicate", selected: false, reason: "Matches existing trade." },
      { id: "r-3", index: 3, kind: "Buy", date: "invalid", instrumentLabel: "Broken Row", amountLabel: "—", state: "malformed", selected: false, reason: "Invalid date." },
    ];
    render(
      <BatchActivityReviewPanel
        mode="trades"
        pasteText="2025-03-10, BUY, SAMPLE, 2, 100"
        onChangePasteText={jest.fn()}
        onParse={jest.fn()}
        rows={rows}
        onToggleRow={onToggle}
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );
    const checks = [...container.querySelectorAll('input[type="checkbox"]')];
    expect(checks).toHaveLength(3);
    expect(checks[0].disabled).toBe(false);
    expect(checks[1].disabled).toBe(true);
    expect(checks[2].disabled).toBe(true);
    act(() => checks[0].click());
    expect(onToggle).toHaveBeenCalledWith(0, false);
    act(() => btn("Post 1 row").click());
    expect(onConfirm).toHaveBeenCalledTimes(1);

    render(<BatchActivityReviewPanel rows={rows} status="stale" onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(btn("Post 1 row").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);

    render(<BatchActivityReviewPanel rows={rows} offline onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(btn("Post 1 row").disabled).toBe(true);

    render(<BatchActivityReviewPanel rows={rows} status="pending" onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(btn("Posting…").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(true);

    render(<BatchActivityReviewPanel rows={rows} readOnly onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(btn("Post 1 row")).toBeUndefined();

    // Verify numeric 0 order label, duplicate ID lock, tabpanel wiring, loading & error states.
    const onMode = jest.fn();
    render(
      <BatchActivityReviewPanel
        mode="trades"
        onChangeMode={onMode}
        rows={[{ id: "dup", index: 0, instrumentLabel: "ZeroRow", amountLabel: "INR 10.00", state: "ready" }, { id: "dup", index: 1, instrumentLabel: "DupRow", amountLabel: "INR 10.00", state: "ready" }]}
        onToggleRow={onToggle}
        onConfirm={onConfirm}
      />
    );
    expect(container.querySelector('[role="tabpanel"]')).not.toBeNull();
    expect(container.textContent).toContain("Duplicate ID");
    expect(btn("Post 0 rows").disabled).toBe(true);
    expect(container.querySelector('input[aria-label="Include row 0 ZeroRow"]')).not.toBeNull();

    render(<BatchActivityReviewPanel rows={rows} state="error" errorMessage="Parse failed." status="error" onRetry={jest.fn()} onCancel={jest.fn()} />);
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(container.textContent).toContain("Parse failed.");

    render(<BatchActivityReviewPanel rows={[]} readOnly />);
    expect(container.textContent).toContain("No pasted rows are loaded for review.");
  });

  test("GeographyExposurePanel keeps unknown share visible and handles empty/loading/error", () => {
    const onScope = jest.fn();
    render(
      <GeographyExposurePanel
        scope="all"
        onChangeScope={onScope}
        currency="INR"
        totalLabel="INR 10,00,000.00"
        unassignedShareLabel="25%"
        regions={[
          { id: "in", label: "India", percent: 75, percentLabel: "75%", valueLabel: "INR 7,50,000.00", count: 4 },
          { id: "unk", label: "Unknown / unassigned", percent: 25, percentLabel: "25%", valueLabel: "INR 2,50,000.00", count: 1, unknown: true },
        ]}
      />
    );
    expect(container.textContent).toContain("Unassigned: 25%");
    expect(container.textContent).toContain("Unknown / unassigned");
    act(() => btn("Equity only").click());
    expect(onScope).toHaveBeenCalledWith("equity");

    render(<GeographyExposurePanel regions={[]} state="ready" />);
    expect(container.textContent).toContain("No holdings in this scope");

    render(<GeographyExposurePanel state="error" errorMessage="Breakdown failed." onRetry={jest.fn()} />);
    expect(container.textContent).toContain("Breakdown failed.");

    render(
      <GeographyExposurePanel
        currency=""
        unassignedShareLabel="10%"
        state="loading"
        regions={[{ id: "a", label: "NullShare", percent: null, valueLabel: "INR 10.00" }]}
      />
    );
    expect(container.textContent).not.toContain("Unassigned: 10%");
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    render(
      <GeographyExposurePanel
        currency=""
        regions={[
          { id: "a", label: "NullPct", percent: null, valueLabel: "INR 10.00" },
          { id: "b", label: "EmptyPct", percent: "", valueLabel: "INR 20.00" },
        ]}
      />
    );
    expect(container.textContent).not.toContain("0%");
    expect(container.textContent).toContain("—");
  });

  test("ScenarioEstimatePanel shows isolated disclaimer and incomplete, no_solution and estimate states", () => {
    const onCalc = jest.fn();
    const base = {
      scenarios: [{ id: "xirr", label: "XIRR" }, { id: "sip", label: "SIP" }],
      activeScenarioId: "xirr",
      onSelectScenario: jest.fn(),
      fields: [{ key: "rate", label: "Annual return", unit: "% p.a.", required: true }],
      values: { rate: "12" },
      onChangeInput: jest.fn(),
      onCalculate: onCalc,
      onReset: jest.fn(),
    };
    render(<ScenarioEstimatePanel {...base} result={{ state: "incomplete", summary: "Add cash flows." }} />);
    expect(container.textContent).toContain("Estimates only");
    expect(container.textContent).toContain("Add cash flows.");

    render(<ScenarioEstimatePanel {...base} result={{ state: "no_solution", summary: "Mixed signs required." }} />);
    expect(container.textContent).toContain("No solution found");

    render(
      <ScenarioEstimatePanel
        {...base}
        result={{
          state: "estimate",
          headlineLabel: "Estimated XIRR",
          headlineValue: "12.4% p.a.",
          rows: [{ id: "invested", label: "Total invested", valueLabel: "INR 1,20,000.00" }],
          assumptions: ["Pre-tax hypothetical estimate."],
        }}
      />
    );
    expect(container.textContent).toContain("12.4% p.a.");
    expect(container.textContent).toContain("Pre-tax hypothetical estimate.");
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onCalc).toHaveBeenCalledTimes(1);

    // Numeric 0 activeScenarioId, error shown even when fields empty, pending locks TabList, SelectField, offline.
    const onSelectScen = jest.fn();
    render(
      <ScenarioEstimatePanel
        scenarios={[{ id: 0, label: "Zero Scenario" }, { id: 1, label: "One" }]}
        activeScenarioId={0}
        onSelectScenario={onSelectScen}
        fields={[]}
        status="error"
        statusMessage="Bad inputs."
        offline
      />
    );
    expect(container.querySelector('[role="tab"][aria-selected="true"]').textContent).toBe("Zero Scenario");
    expect(container.textContent).toContain("Bad inputs.");
    expect(container.textContent).toContain("Offline");

    render(
      <ScenarioEstimatePanel
        {...base}
        fields={[{ key: "freq", label: "Frequency", type: "select", options: [{ value: "m", label: "Monthly" }] }]}
        status="pending"
        onSelectScenario={onSelectScen}
      />
    );
    act(() => btn("SIP").click());
    expect(onSelectScen).not.toHaveBeenCalled();
    expect(container.querySelector("select").disabled).toBe(true);
  });

  test("AssetTypeChooserPanel searches types, blocks unsupported choices and clears empty queries", () => {
    const onSelect = jest.fn();
    render(
      <AssetTypeChooserPanel
        groups={[
          {
            id: "market",
            label: "Market holdings",
            items: [
              { id: "stock", label: "Direct stock", icon: "timeline", description: "Listed equity lot.", supported: true },
              { id: "pms", label: "PMS / AIF", icon: "wallet", supported: false },
            ],
          },
        ]}
        onSelectType={onSelect}
        onCancel={jest.fn()}
      />
    );
    const pmsBtn = [...container.querySelectorAll("button")].find(b => b.textContent.includes("PMS / AIF"));
    expect(pmsBtn.disabled).toBe(true);
    const stockBtn = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Direct stock"));
    act(() => stockBtn.click());
    expect(onSelect).toHaveBeenCalledWith("stock");

    const search = container.querySelector('input[type="search"]');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(search, "zzz-none");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("No matching asset types");
    act(() => btn("Clear search").click());
    expect(container.textContent).toContain("Direct stock");

    const onCancel = jest.fn();
    render(
      <AssetTypeChooserPanel
        groups={[
          {
            id: "g",
            label: "Other",
            items: [
              { id: 0, label: "Zero ID Type", supported: true },
              { label: "Missing ID Type", supported: true },
            ],
          },
        ]}
        onSelectType={onSelect}
        onCancel={onCancel}
      />
    );
    const missingBtn = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Missing ID Type"));
    expect(missingBtn.disabled).toBe(true);
    const zeroBtn = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Zero ID Type"));
    act(() => zeroBtn.click());
    expect(onSelect).toHaveBeenCalledWith(0);
    act(() => btn("Cancel").click());
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
