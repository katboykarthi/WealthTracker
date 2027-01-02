import { act } from "react";
import { createRoot } from "react-dom/client";
import PixelAuraBackground from "./PixelAuraBackground";
import {
  defaultBackdrop,
  readBackdrop,
  readPrivacyBlur,
  saveBackdrop,
  savePrivacyBlur,
} from "../../design-system/theme/preferences";

jest.mock("./pixel-aura.css", () => ({}));

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.clear();
});

describe("PixelAuraBackground", () => {
  test("renders pixel-live canvas and film-grain overlay by default", () => {
    act(() => root.render(<PixelAuraBackground />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("pixel-live");
    expect(el.querySelector("canvas")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).not.toBeNull();
  });

  test("renders market-grid SVG wireframe with theme-synced classes and grain overlay", () => {
    act(() => root.render(<PixelAuraBackground mode="market-grid" />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("market-grid");
    expect(el.querySelector("canvas")).toBeNull();
    expect(el.querySelector("svg")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grid-line")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-line-primary")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-line-error")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).not.toBeNull();
  });

  test("renders solid matte layer with no canvas, grid, or grain overlay", () => {
    act(() => root.render(<PixelAuraBackground mode="matte" />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("matte");
    expect(el.querySelector("canvas")).toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grid")).toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).toBeNull();
  });

  test("renders Rose-Espresso warm mesh gradient with grain overlay and no canvas", () => {
    act(() => root.render(<PixelAuraBackground mode="rose" />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("rose");
    expect(el.querySelector("canvas")).toBeNull();
    expect(el.querySelector(".wt-pixel-aura-rose")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).not.toBeNull();
  });

  test("renders Night Window zero-byte horizon glow with ambient phase and grain overlay", () => {
    act(() => root.render(<PixelAuraBackground mode="night-window" />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("night-window");
    expect(["day", "dusk", "night"]).toContain(el.dataset.ambientPhase);
    expect(el.querySelector("canvas")).toBeNull();
    expect(el.querySelector(".wt-pixel-aura-window")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).not.toBeNull();
  });

  test("renders Teal & Mustard 60-30-10 backdrop layer with grain overlay and no canvas", () => {
    act(() => root.render(<PixelAuraBackground mode="teal-brass" />));
    const el = container.querySelector(".wt-pixel-aura");
    expect(el.dataset.mode).toBe("teal-brass");
    expect(el.querySelector("canvas")).toBeNull();
    expect(el.querySelector(".wt-pixel-aura-teal")).not.toBeNull();
    expect(el.querySelector(".wt-pixel-aura-grain")).not.toBeNull();
  });
});

describe("backdrop and privacy blur preferences", () => {
  test("defaults cleanly and persists valid values under wealthtracker.theme.*", () => {
    expect(readBackdrop()).toBe(defaultBackdrop);
    expect(saveBackdrop("invalid")).toBe(false);
    expect(saveBackdrop("market-grid")).toBe(true);
    expect(readBackdrop()).toBe("market-grid");
    expect(saveBackdrop("night-window")).toBe(true);
    expect(readBackdrop()).toBe("night-window");
    expect(saveBackdrop("teal-brass")).toBe(true);
    expect(readBackdrop()).toBe("teal-brass");
    expect(localStorage.getItem("wealthtracker.theme.backdrop")).toBe("teal-brass");

    expect(readPrivacyBlur()).toBe(false);
    expect(savePrivacyBlur(true)).toBe(true);
    expect(readPrivacyBlur()).toBe(true);
    expect(localStorage.getItem("wealthtracker.theme.blur")).toBe("true");
  });
});
