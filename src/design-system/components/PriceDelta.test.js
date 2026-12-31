import { act } from "react";
import { createRoot } from "react-dom/client";
import { PriceDelta } from "./PriceDelta";

let mockPrivacyBlur = false;
jest.mock("../motion/motion.css", () => ({}));
jest.mock("../theme/ThemeProvider", () => ({
  useTheme: () => ({ privacyBlur: mockPrivacyBlur }),
}));

describe("PriceDelta", () => {
  const origMatchMedia = window.matchMedia;
  let container;
  let root;

  beforeEach(() => {
    jest.useFakeTimers();
    global.IS_REACT_ACT_ENVIRONMENT = true;
    mockPrivacyBlur = false;
    window.matchMedia = () => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
    window.matchMedia = origMatchMedia;
  });

  test("tints up/down with decorative arrow when real numeric value changes and clears cleanly", () => {
    act(() => root.render(<PriceDelta value={100}>₹100</PriceDelta>));
    expect(container.querySelector(".wt-price-delta").hasAttribute("data-delta")).toBe(false);

    act(() => root.render(<PriceDelta value={105}>₹105</PriceDelta>));
    expect(container.querySelector(".wt-price-delta").getAttribute("data-delta")).toBe("up");
    const arrow = container.querySelector(".wt-price-arrow");
    expect(arrow.textContent).toBe("↑");
    expect(arrow.getAttribute("aria-hidden")).toBe("true");

    act(() => jest.advanceTimersByTime(950));
    expect(container.querySelector(".wt-price-delta").hasAttribute("data-delta")).toBe(false);

    act(() => root.render(<PriceDelta value={98}>₹98</PriceDelta>));
    expect(container.querySelector(".wt-price-delta").getAttribute("data-delta")).toBe("down");
    expect(container.querySelector(".wt-price-arrow").textContent).toBe("↓");
  });

  test("suppresses tint and arrow when privacyBlur or reduced motion is active", () => {
    mockPrivacyBlur = true;
    act(() => root.render(<PriceDelta value={100}>₹100</PriceDelta>));
    act(() => root.render(<PriceDelta value={120}>₹120</PriceDelta>));
    expect(container.querySelector(".wt-price-delta").hasAttribute("data-delta")).toBe(false);
    expect(container.querySelector(".wt-price-arrow")).toBeNull();
  });
});
