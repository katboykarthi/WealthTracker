import { act } from "react";
import { createRoot } from "react-dom/client";
import { AutoPriceConsentCard } from "./AutoPriceConsentCard";
import { HoldingQuoteCard } from "./HoldingQuoteCard";
import { BackupRestoreReviewPanel } from "./BackupRestoreReviewPanel";
import { RecoveryStatusBanner } from "./RecoveryStatusBanner";
import { SYNTHETIC_BACKUP_COMPARISON, SYNTHETIC_RESTORE_PLAN } from "../fixtures/phase1Fixtures";

jest.mock("./pricing-recovery.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../features/wealth/quote-status.css", () => ({}));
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

describe("Pricing & recovery UI workflows", () => {
  test("AutoPriceConsentCard handles opt-in key reveal, rate limit, active pause toggles and offline", () => {
    const onEnable = jest.fn();
    render(
      <AutoPriceConsentCard
        status="off"
        sessionKey="demo-key-123"
        keyError="Invalid key format."
        onChangeSessionKey={jest.fn()}
        onEnable={onEnable}
      />
    );
    const keyInput = container.querySelector('input[type="password"]');
    expect(keyInput).not.toBeNull();
    expect(container.textContent).toContain("Invalid key format.");
    act(() => container.querySelector('button[aria-label="Show session key"]').click());
    expect(container.querySelector('input[type="text"]').value).toBe("demo-key-123");

    const onToggle = jest.fn();
    render(
      <AutoPriceConsentCard
        status="rate_limited"
        listings={[{ code: "NSE:DEMO", paused: false, statusLabel: "Queued" }]}
        onToggleListing={onToggle}
        onRefresh={jest.fn()}
        onDisable={jest.fn()}
      />
    );
    expect(container.textContent).toContain("Provider cooldown active");
    act(() => container.querySelector('input[type="checkbox"]').click());
    expect(onToggle).toHaveBeenCalledWith("NSE:DEMO", false);

    render(
      <AutoPriceConsentCard
        status="error"
        sessionActive
        statusMessage="Refresh timed out."
        listings={[{ code: "NSE:DEMO", paused: false }]}
        onRefresh={jest.fn()}
        onDisable={jest.fn()}
      />
    );
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.textContent).toContain("Refresh timed out.");
    expect(container.textContent).toContain("Turn off");
  });

  test("HoldingQuoteCard surfaces ambiguous listing warning and read-only lock", () => {
    render(
      <HoldingQuoteCard
        holdingName="Demo Equity"
        freshness="ambiguous"
        readOnly
        onRefresh={jest.fn()}
      />
    );
    expect(container.textContent).toContain("Multiple or missing exchange listings found");
    expect(container.textContent).toContain("Read-only quote");
    expect([...container.querySelectorAll("button")].some(b => b.textContent === "Refresh now")).toBe(false);
  });

  test("BackupRestoreReviewPanel gates restore behind privacy ack, recovery verification and RESTORE phrase", () => {
    const onConfirm = jest.fn();
    render(
      <BackupRestoreReviewPanel
        stage="ready"
        privacyAcknowledged
        downloaded
        comparison={SYNTHETIC_BACKUP_COMPARISON}
        restorePlan={SYNTHETIC_RESTORE_PLAN}
        recoveryVerified
        confirmationText="WRONG"
        onConfirmRestore={onConfirm}
      />
    );
    const restoreBtn = [...container.querySelectorAll("button")].find(b => b.textContent === "Restore reviewed records");
    expect(restoreBtn.disabled).toBe(true);

    render(
      <BackupRestoreReviewPanel
        stage="ready"
        privacyAcknowledged
        downloaded
        comparison={SYNTHETIC_BACKUP_COMPARISON}
        restorePlan={SYNTHETIC_RESTORE_PLAN}
        recoveryVerified
        confirmationText="RESTORE"
        onConfirmRestore={onConfirm}
      />
    );
    const enabledBtn = [...container.querySelectorAll("button")].find(b => b.textContent === "Restore reviewed records");
    expect(enabledBtn.disabled).toBe(false);
    act(() => enabledBtn.click());
    expect(onConfirm).toHaveBeenCalledTimes(1);

    render(<BackupRestoreReviewPanel stage="verify_failed" onReload={jest.fn()} />);
    expect(container.textContent).toContain("Saved, but verification did not finish");
  });

  test("RecoveryStatusBanner preserves edit guidance and triggers retry/reload", () => {
    const onRetry = jest.fn();
    const onReload = jest.fn();
    render(<RecoveryStatusBanner kind="sync_conflict" onRetry={onRetry} onReload={onReload} />);
    expect(container.textContent).toContain("Your edits are still here");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Retry").click());
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Reload latest").click());
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
