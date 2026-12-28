import { act } from "react";
import { createRoot } from "react-dom/client";
import { CashOverlapComparison } from "./CashOverlapComparison";
import { DividendReceiptsPanel } from "./DividendReceiptsPanel";
import { HistoricalSnapshotReview } from "./HistoricalSnapshotReview";

jest.mock("./portfolio-review.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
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
const btn = label => [...container.querySelectorAll("button")].find(el => el.textContent.trim() === label);

describe("Phase 3 portfolio review UI", () => {
  test("CashOverlapComparison handles unsupported, empty, review-needed and populated states without inclusion switches", () => {
    render(
      <CashOverlapComparison
        accountName="Sample Savings"
        currency="JPY"
        ledgerBalanceLabel="JPY 50,000"
        comparison={null}
      />
    );
    expect(container.textContent).toContain("Comparison unsupported");
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
    expect(container.querySelector("select")).toBeNull();

    render(<CashOverlapComparison accountName="Sample Savings" currency="INR" ledgerBalanceLabel="INR 1,200.00" comparison={undefined} />);
    expect(container.textContent).toContain("Comparison unsupported");

    render(<CashOverlapComparison accountName="Sample Savings" currency="INR" state="loading" />);
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    render(<CashOverlapComparison accountName="Sample Savings" currency="INR" state="error" errorMessage="Read failed." onRetry={jest.fn()} />);
    expect(container.textContent).toContain("Read failed.");

    render(<CashOverlapComparison accountName="Sample Savings" currency="INR" ledgerBalanceLabel="INR 1,200.00" offline comparison={{ assets: [] }} />);
    expect(container.textContent).toContain("Offline");

    render(
      <CashOverlapComparison
        accountName="Sample Savings"
        currency="INR"
        ledgerBalanceLabel="INR 1,200.00"
        comparison={{ assets: [], assetsTotalLabel: "", differenceLabel: "", requiresReview: false }}
      />
    );
    expect(container.textContent).toContain("No same-currency cash assets");

    render(
      <CashOverlapComparison
        accountName="Sample Savings"
        currency="INR"
        ledgerBalanceLabel="INR 1,200.00"
        comparison={{
          assetsTotalLabel: "INR 1,200.00",
          differenceLabel: "",
          requiresReview: true,
          assets: [
            { id: "c-1", name: "Emergency Cash", balanceLabel: "INR 1,200.00", sourceLabel: "Cash asset" },
            { id: "c-1", name: "Reserve Bucket", balanceLabel: "INR 0.00" },
          ],
        }}
        onClose={jest.fn()}
      />
    );
    expect(container.textContent).toContain("Difference requires review");
    expect(container.textContent).toContain("Emergency Cash");
    expect(container.textContent).toContain("Reserve Bucket");
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
    expect(btn("Close")).toBeDefined();
  });

  test("DividendReceiptsPanel handles closed positions, identity lock, empty state and record callback", () => {
    const onRecord = jest.fn();
    const onInspect = jest.fn();
    render(
      <DividendReceiptsPanel
        holdingName="Sample Corp"
        listing="NSE:SAMPLE"
        currency="INR"
        totalLabel="INR 450.00"
        closedPosition
        receipts={[
          { id: 0, label: "Q4 Dividend", date: "2025-03-15", amountLabel: "INR 450.00", accountLabel: "Everyday Savings", eligible: true, statusLabel: "Eligible" },
          { id: "div-2", label: "Q4 Dividend", date: "2025-03-16", amountLabel: "INR 100.00", eligible: false, statusLabel: "Needs review" },
        ]}
        onRecordDividend={onRecord}
        onInspectReceipt={onInspect}
      />
    );
    expect(container.textContent).toContain("Closed position");
    expect(container.textContent).toContain("Eligible");
    expect(container.textContent).toContain("Needs review");
    act(() => btn("Record dividend").click());
    expect(onRecord).toHaveBeenCalledTimes(1);
    act(() => container.querySelector('button[aria-label="Inspect receipt Q4 Dividend 2025-03-15 INR 450.00"]').click());
    expect(onInspect).toHaveBeenCalledWith(0);

    render(<DividendReceiptsPanel holdingName="Sample Corp" currency="INR" state="error" errorMessage="Load failed." onRecordDividend={onRecord} />);
    expect(btn("Record dividend").disabled).toBe(true);

    render(<DividendReceiptsPanel holdingName="Sample Corp" currency="INR" offline onRecordDividend={onRecord} />);
    expect(btn("Record dividend").disabled).toBe(true);

    render(<DividendReceiptsPanel holdingName="Sample Corp" currency="INR" disabled onRecordDividend={onRecord} />);
    expect(btn("Record dividend").disabled).toBe(true);

    render(<DividendReceiptsPanel holdingName="Sample Corp" currency="INR" readOnly onRecordDividend={onRecord} />);
    expect(btn("Record dividend")).toBeUndefined();

    render(
      <DividendReceiptsPanel
        holdingName="Sample Corp"
        currency="INR"
        receipts={[]}
        identityBlocked
        onRecordDividend={onRecord}
      />
    );
    expect(container.textContent).toContain("Holding identity needs attention");
    expect(container.textContent).toContain("No linked dividend receipts");
    expect(btn("Record dividend").disabled).toBe(true);
  });

  test("HistoricalSnapshotReview handles unknown debt, negative net, same-day warning, pending, stale, error and offline", () => {
    const onConfirm = jest.fn();
    const onBack = jest.fn();
    render(
      <HistoricalSnapshotReview
        preview={{
          date: "2025-03-10",
          currency: "INR",
          source: "Annual statement",
          assetsLabel: "INR 1,00,000.00",
          liabilitiesLabel: "",
          netLabel: "",
          liabilitiesUnknown: true,
        }}
        sameDayCount={2}
        onConfirm={onConfirm}
        onBack={onBack}
      />
    );
    expect(container.textContent).toContain("2 snapshots already exist on this date");
    expect(container.textContent).toContain("Excluded from net trend (debt unknown)");
    expect(container.textContent).toContain("Unknown");
    act(() => btn("Save past snapshot").click());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    act(() => btn("Edit draft").click());
    expect(onBack).toHaveBeenCalledTimes(1);

    render(
      <HistoricalSnapshotReview
        preview={{
          date: "2025-03-10",
          currency: "INR",
          source: "Audit sheet",
          assetsLabel: "INR 50,000.00",
          liabilitiesLabel: "INR 75,000.00",
          netLabel: "INR −25,000.00",
          liabilitiesUnknown: false,
        }}
        status="stale"
        onConfirm={onConfirm}
        onBack={onBack}
      />
    );
    expect(container.textContent).toContain("Negative net");
    expect(btn("Save past snapshot").disabled).toBe(true);
    expect(btn("Edit draft").disabled).toBe(false);

    render(<HistoricalSnapshotReview preview={null} status="pending" onConfirm={onConfirm} onBack={onBack} />);
    expect(btn("Saving…").disabled).toBe(true);
    expect(btn("Edit draft").disabled).toBe(true);

    render(<HistoricalSnapshotReview preview={null} onConfirm={onConfirm} onBack={onBack} />);
    expect(container.textContent).toContain("Incomplete");

    render(
      <HistoricalSnapshotReview
        preview={{ date: "2025-03-10", currency: "INR", source: "Audit sheet", assetsLabel: "INR 10.00", liabilitiesMinor: null, netMinor: null }}
        sameDayCount={1}
        onConfirm={onConfirm}
        onBack={onBack}
      />
    );
    expect(container.textContent).toContain("1 snapshot already exists on this date");
    expect(container.textContent).toContain("Excluded from net trend (debt unknown)");

    render(
      <HistoricalSnapshotReview
        preview={{ date: "2025-03-10", currency: "INR", source: "Audit sheet", assetsLabel: "₹10.00", liabilitiesLabel: "₹35.00", netLabel: "₹-25.00" }}
        readOnly
        onConfirm={onConfirm}
        onBack={onBack}
      />
    );
    expect(container.textContent).toContain("Negative net");
    expect(btn("Save past snapshot")).toBeUndefined();

    render(
      <HistoricalSnapshotReview
        preview={{ date: "2025-03-10", currency: "INR", source: "Audit sheet", assetsLabel: "INR 10.00", liabilitiesLabel: "INR 0.00", netLabel: "INR 10.00" }}
        offline
        status="error"
        statusMessage="Network lost."
        onConfirm={onConfirm}
        onCancel={onBack}
      />
    );
    expect(container.textContent).toContain("Network lost.");
    expect(btn("Save past snapshot").disabled).toBe(true);
    expect(btn("Cancel").disabled).toBe(false);
  });
});
