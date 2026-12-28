import { act } from "react";
import { createRoot } from "react-dom/client";
import { LongTermSavingsCard } from "./LongTermSavingsCard";
import { ValuationBasisPanel } from "./ValuationBasisPanel";
import { PreferencesAndChannelsPanel } from "./PreferencesAndChannelsPanel";
import { HelpAndInstallPanel } from "./HelpAndInstallPanel";

jest.mock("./specialist-assets.css", () => ({}));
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

describe("Phase 5 specialist assets, preferences & help UI", () => {
  test("LongTermSavingsCard separates paid contributions from valuation and handles unknown/error/readOnly/numeric 0 ID", () => {
    const onUpdate = jest.fn();
    const onInspect = jest.fn();
    render(
      <LongTermSavingsCard
        items={[
          { id: 0, name: "EPF Account", productType: "EPF", currency: "INR", paidLabel: "INR 3,00,000.00", valueLabel: "INR 4,10,000.00", valuationStatus: "estimated", asOf: "2025-03-31" },
          { id: "pol-1", name: "Term Plan", productType: "Insurance", currency: "INR", paidLabel: "INR 40,000.00", valueLabel: "", valuationStatus: "unknown", note: "Surrender value not entered." },
        ]}
        onUpdateValuation={onUpdate}
        onInspect={onInspect}
      />
    );
    expect(container.textContent).toContain("Manual estimate");
    expect(container.textContent).toContain("Value unknown");
    expect(container.textContent).toContain("Surrender value not entered.");
    act(() => container.querySelector('button[aria-label="Inspect EPF Account"]').click());
    expect(onInspect).toHaveBeenCalledWith(0);
    act(() => container.querySelector('button[aria-label="Update value for EPF Account"]').click());
    expect(onUpdate).toHaveBeenCalledWith(0);

    render(<LongTermSavingsCard items={[]} state="ready" />);
    expect(container.textContent).toContain("No long-term products yet");

    render(<LongTermSavingsCard state="error" errorMessage="Load failed." onRetry={jest.fn()} />);
    expect(container.textContent).toContain("Load failed.");

    render(<LongTermSavingsCard items={[{ id: 1, name: "PPF", valuationStatus: "confirmed" }]} readOnly onUpdateValuation={onUpdate} />);
    expect(btn("Update value")).toBeUndefined();

    render(<LongTermSavingsCard state="loading" />);
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    render(
      <LongTermSavingsCard
        items={[
          { id: 1, name: "PPF", productType: "PPF", valueLabel: "INR 50.00" },
          { id: 2, name: "PPF", productType: "VPF", asOf: "2025-03-31", valuationStatus: "estimated" },
        ]}
        onInspect={onInspect}
      />
    );
    expect(container.textContent).toContain("INR 50.00");
    expect(container.querySelector('button[aria-label="Inspect PPF PPF"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Inspect PPF VPF"]')).not.toBeNull();
  });

  test("ValuationBasisPanel displays explicit units, purity, dates and incomplete basis warnings", () => {
    const onEdit = jest.fn();
    render(
      <ValuationBasisPanel
        items={[
          { id: 0, name: "Gold Coins", kindLabel: "Physical metal", currency: "INR", quantityLabel: "20", unit: "g", purityLabel: "24K", costLabel: "INR 1,20,000.00", valueLabel: "INR 1,60,000.00", asOf: "2025-03-20", basisState: "manual" },
          { id: "p-1", name: "Plot", kindLabel: "Property", currency: "INR", costLabel: "INR 25,00,000.00", valueLabel: "", basisState: "incomplete", warning: "Missing current valuation date." },
        ]}
        onEditItem={onEdit}
      />
    );
    expect(container.textContent).toContain("20 g");
    expect(container.textContent).toContain("Purity: 24K");
    expect(container.textContent).toContain("Missing current valuation date.");
    act(() => container.querySelector('button[aria-label="Edit valuation for Gold Coins"]').click());
    expect(onEdit).toHaveBeenCalledWith(0);

    render(<ValuationBasisPanel items={[]} />);
    expect(container.textContent).toContain("No metal or property holdings");

    render(<ValuationBasisPanel state="loading" />);
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    render(<ValuationBasisPanel state="error" errorMessage="Valuation error." onRetry={jest.fn()} />);
    expect(container.textContent).toContain("Valuation error.");

    render(<ValuationBasisPanel items={[{ id: 1, name: "Silver", quantityLabel: 0, unit: "g", basisState: "manual" }]} offline onEditItem={onEdit} />);
    expect(container.textContent).toContain("0 g");
    expect(btn("Edit valuation").disabled).toBe(true);

    render(<ValuationBasisPanel items={[{ id: 1, name: "Silver", basisState: "manual" }]} readOnly onEditItem={onEdit} />);
    expect(btn("Edit valuation")).toBeUndefined();
  });

  test("PreferencesAndChannelsPanel handles theme, currency, hide amounts and honest channel states without billing", () => {
    const onTheme = jest.fn();
    const onCurrency = jest.fn();
    const onToggleHide = jest.fn();
    render(
      <PreferencesAndChannelsPanel
        themeLabel="Dark"
        onOpenTheme={onTheme}
        displayCurrency="EUR"
        currencies={["INR", "USD"]}
        onChangeCurrency={onCurrency}
        hideAmounts={false}
        onToggleHideAmounts={onToggleHide}
        channels={[
          { id: "local", label: "In-app banners", description: "Shown while open.", availability: "local_only" },
          { id: "email", label: "Email digests", description: "No mail provider enabled.", availability: "unavailable" },
        ]}
        offline
      />
    );
    expect(container.textContent).toContain("Local only");
    expect(container.textContent).toContain("Not configured");
    expect(container.textContent).toContain("Offline");
    expect(container.querySelector("select").value).toBe("EUR");
    act(() => btn("Change theme").click());
    expect(onTheme).toHaveBeenCalledTimes(1);
    act(() => container.querySelector('input[type="checkbox"]').click());
    expect(onToggleHide).toHaveBeenCalledWith(true);

    render(
      <PreferencesAndChannelsPanel
        displayCurrency="INR"
        currencies={["INR", "INR", "USD"]}
        onChangeCurrency={onCurrency}
        readOnly
      />
    );
    expect(container.querySelectorAll("option")).toHaveLength(2);
    expect(container.querySelector("select").disabled).toBe(true);
    expect(container.textContent).toContain("Read-only");

    render(<PreferencesAndChannelsPanel state="error" errorMessage="Prefs failed." onRetry={jest.fn()} />);
    expect(container.textContent).toContain("Prefs failed.");
  });

  test("HelpAndInstallPanel gates install trigger strictly on installable and shows update & offline readiness", () => {
    const onInstall = jest.fn();
    const onUpdate = jest.fn();
    render(
      <HelpAndInstallPanel
        installable={false}
        installed={false}
        guides={[{ id: "imp", icon: "upload", title: "Statement imports", summary: "Preview before posting." }]}
        onInstall={onInstall}
      />
    );
    expect(btn("Install app")).toBeUndefined();
    expect(container.textContent).toContain("Statement imports");

    render(
      <HelpAndInstallPanel
        installable
        offline
        offlineReady
        updateReady
        onInstall={onInstall}
        onDismissInstall={jest.fn()}
        onApplyUpdate={onUpdate}
      />
    );
    act(() => btn("Install app").click());
    expect(onInstall).toHaveBeenCalledTimes(1);
    act(() => btn("Reload to update").click());
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("cached for offline reading");

    render(<HelpAndInstallPanel installed guides={[{ id: "bad", icon: "unknown-icon", title: "Fallback Guide" }]} />);
    expect(container.textContent).toContain("Installed");
    expect(container.textContent).toContain("Fallback Guide");

    render(<HelpAndInstallPanel installable dismissed />);
    expect(container.textContent).toContain("Dismissed");
    expect(btn("Install app")).toBeUndefined();

    render(<HelpAndInstallPanel installable pending onInstall={onInstall} onDismissInstall={jest.fn()} />);
    expect(btn("Opening…").disabled).toBe(true);
    expect(btn("Not now").disabled).toBe(true);
  });
});
