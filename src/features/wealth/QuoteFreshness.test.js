import { act } from "react";
import { createRoot } from "react-dom/client";
import { QuoteFreshness } from "./QuoteFreshness";
import { ManualPriceOverride } from "./ManualPriceOverride";

jest.mock("./quote-status.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/motion/motion.css", () => ({}));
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

function setInput(input, value) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("QuoteFreshness", () => {
  test.each([
    ["live", "Live", "success"],
    ["delayed", "Delayed", "info"],
    ["previous_close", "Previous close", "secondary"],
    ["stale", "Stale", "warning"],
    ["manual", "Manual override", "tertiary"],
    ["unpriced", "Unpriced", "error"],
    ["ambiguous", "Confirm listing", "warning"],
    ["loading", "Refreshing…", "primary"],
    ["unknown", "Unpriced", "error"],
  ])("renders explicit text and tone for %p", (freshness, label, tone) => {
    render(<QuoteFreshness freshness={freshness} priceLabel={freshness === "live" ? "₹100.00" : ""} />);
    const badge = container.querySelector(".wt-quote-badge");
    expect(badge.textContent).toBe(label);
    expect(badge.getAttribute("data-tone")).toBe(tone);
  });

  test("never labels a quote Live when offline, errored or missing a price", () => {
    render(<QuoteFreshness freshness="live" priceLabel="   " />);
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Unpriced");
    expect(container.querySelector(".wt-quote-price").textContent).toBe("—");

    render(<QuoteFreshness freshness="live" priceLabel="₹100.00" offline />);
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Stale");

    render(<QuoteFreshness freshness="live" priceLabel="₹100.00" error="Provider failed" />);
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Stale");
  });

  test("shows listing, source and quoted timestamp with timezone and never substitutes zero when unpriced", () => {
    render(
      <QuoteFreshness freshness="delayed" exchange="NSE" symbol="INFY"
        source="Sample Feed" quotedAt="25 Dec 2026, 15:15 IST" priceLabel="₹1,842.50" />
    );
    expect(container.querySelector(".wt-quote-price").textContent).toBe("₹1,842.50");
    expect(container.querySelector(".wt-quote-meta").textContent).toContain("NSE:INFY");
    expect(container.querySelector(".wt-quote-meta").textContent).toContain("Sample Feed");
    expect(container.querySelector(".wt-quote-meta").textContent).toContain("25 Dec 2026, 15:15 IST");

    render(<QuoteFreshness freshness="unpriced" offline />);
    expect(container.querySelector(".wt-quote-price").textContent).toBe("—");
    expect(container.querySelector('[role="status"]').textContent).toContain("no saved quote");
  });

  test("keeps last valid price visible on offline and failed refresh", () => {
    render(
      <QuoteFreshness freshness="stale" priceLabel="$214.10" quotedAt="24 Dec 2026, 16:00 EST"
        offline error="Rate limit reached. Try again later." />
    );
    expect(container.querySelector(".wt-quote-price").textContent).toBe("$214.10");
    expect(container.querySelector('[role="status"]').textContent).toContain("keeping the last valid quote");
    expect(container.querySelector('[role="alert"]').textContent).toContain("Rate limit reached");
  });
});

describe("ManualPriceOverride", () => {
  test("triggers refresh, opens/submits trimmed override, restores focus on Escape and clears active override", () => {
    const onRefresh = jest.fn();
    const onApplyOverride = jest.fn();
    const onClearOverride = jest.fn();

    render(
      <ManualPriceOverride holdingName="Infosys" currencyLabel="INR" quoteLabel="₹1,842.50"
        freshness="delayed" exchange="NSE" symbol="INFY" source="Sample Feed"
        onRefresh={onRefresh} onApplyOverride={onApplyOverride} onClearOverride={onClearOverride} />
    );

    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Refresh now").click());
    expect(onRefresh).toHaveBeenCalledTimes(1);

    const toggle = [...container.querySelectorAll("button")].find(b => b.textContent === "Override price");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    act(() => toggle.click());
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    const form = container.querySelector("form");
    const submit = [...form.querySelectorAll("button")].find(b => b.textContent === "Apply override");
    expect(submit.disabled).toBe(true);

    const input = form.querySelector("input");
    setInput(input, "  1850.25  ");
    expect(submit.disabled).toBe(false);
    act(() => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onApplyOverride).toHaveBeenCalledWith("1850.25");

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => input.dispatchEvent(esc));
    expect(esc.defaultPrevented).toBe(true);
    expect(container.querySelector("form")).toBeNull();
    expect(document.activeElement).toBe(toggle);

    render(
      <ManualPriceOverride holdingName="Infosys" currencyLabel="INR" quoteLabel="₹1,850.25"
        active overrideValue="1850.25" onClearOverride={onClearOverride} />
    );
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Manual override");
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Use automatic quote").click());
    expect(onClearOverride).toHaveBeenCalledTimes(1);
  });

  test("disables Refresh now when busy or offline and keeps override form closed on refresh error", () => {
    render(
      <ManualPriceOverride holdingName="Apple" currencyLabel="USD" quoteLabel="$214.10"
        freshness="delayed" busy onRefresh={jest.fn()} />
    );
    const refresh = [...container.querySelectorAll("button")].find(b => b.getAttribute("aria-busy") === "true");
    expect(refresh.disabled).toBe(true);
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Refreshing…");

    render(
      <ManualPriceOverride holdingName="Apple" currencyLabel="USD" quoteLabel="$214.10"
        freshness="live" offline error="Network unavailable" onRefresh={jest.fn()} />
    );
    const offlineRefresh = [...container.querySelectorAll("button")].find(b => b.textContent === "Refresh now");
    expect(offlineRefresh.disabled).toBe(true);
    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector('[role="alert"]').textContent).toBe("Network unavailable");
    expect(container.querySelector(".wt-quote-badge").textContent).toBe("Stale");
  });

  test("opens editor on overrideError and returns focus on Cancel", () => {
    render(
      <ManualPriceOverride holdingName="Infosys" currencyLabel="INR" quoteLabel="₹1,842.50"
        freshness="delayed" overrideError="Enter a positive price." />
    );
    const form = container.querySelector("form");
    expect(form).not.toBeNull();
    expect(form.querySelector('[role="alert"]').textContent).toBe("Enter a positive price.");

    const toggle = [...container.querySelectorAll("button")].find(b => b.textContent === "Override price");
    act(() => [...form.querySelectorAll("button")].find(b => b.textContent === "Cancel").click());
    expect(container.querySelector("form")).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });
});
