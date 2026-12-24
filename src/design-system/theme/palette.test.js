import { createRoles } from "./palette";
import { seeds, defaults, readTheme, saveTheme, normalizeHex } from "./preferences";

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const x = parseInt(pair, 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const samples = [...Object.values(seeds), "#000000", "#ffffff", "#808080", "#ffff00", "#ff00ff",
  "#00ffff", "#ff0000", "#00ff00", "#0000ff", "#07a879", "#f8eee0"];
const surfaces = ["surface", "surfaceDim", "surfaceBright", "surfaceContainerLowest", "surfaceContainerLow",
  "surfaceContainer", "surfaceContainerHigh", "surfaceContainerHighest"];

describe.each(["light", "dark", "amoled"])("%s role contrast", mode => {
  test.each(samples)("%s", seed => {
    const roles = createRoles(seed, mode);
    function check(a, b, minimum = 4.5) {
      const [lo, hi] = [luminance(roles[a]), luminance(roles[b])].sort((x, y) => x - y);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < minimum) throw Error(a + " on " + b + " = " + ratio);
    }
    for (const name of ["primary", "secondary", "tertiary", "error", "success", "warning", "info"]) {
      const on = "on" + name[0].toUpperCase() + name.slice(1);
      check(on, name);
      check(on + "Container", name + "Container");
      for (const surface of surfaces) check(name, surface);
    }
    for (const surface of surfaces) {
      check("onSurface", surface);
      check("onSurfaceVariant", surface);
      check("outline", surface, 3);
    }
    check("onPrimaryContainer", "tertiaryContainer");
    check("inverseOnSurface", "inverseSurface");
    check("inversePrimary", "inverseSurface");
    for (let i = 0; i < 10; i++) check("chart" + i, "surfaceContainerLow", 3);
    expect(roles.surface === "#000000").toBe(mode === "amoled");
    const levels = surfaces.slice(3).map(key => luminance(roles[key]));
    expect(levels).toEqual([...levels].sort((a, b) => mode === "light" ? b - a : a - b));
  });
});

test("a new seed changes every tonal family while retaining financial semantics", () => {
  const a = createRoles(seeds.ocean, "dark");
  const b = createRoles(seeds.peach, "dark");
  for (const key of ["primary", "secondary", "tertiary", "surface", "outline", "primaryContainer"]) {
    expect(a[key]).not.toBe(b[key]);
  }
  for (const key of ["success", "error", "warning", "info"]) expect(a[key]).toBe(b[key]);
});

test("handle legacy and damaged preferences without accepting arbitrary strings", () => {
  localStorage.clear();
  expect(readTheme()).toEqual(defaults);
  localStorage.setItem("wealthtracker.theme.mode", "amoled");
  localStorage.setItem("wealthtracker.theme.accent", "custom");
  localStorage.setItem("wealthtracker.theme.customAccent", "#F0B4EE");
  expect(readTheme()).toEqual({ ...defaults, mode: "amoled", accent: "custom", customAccent: "#f0b4ee" });
  localStorage.setItem("wealthtracker.theme.accent", "constructor");
  localStorage.setItem("wealthtracker.theme.mode", "invalid");
  localStorage.setItem("wealthtracker.theme.customAccent", "#abc");
  expect(readTheme()).toEqual(defaults);
  expect(saveTheme({ ...defaults, systemFont: true })).toBe(true);
  expect(readTheme().systemFont).toBe(true);
  localStorage.clear();
});

test("hex allows one optional hash and six digits", () => {
  expect(normalizeHex(" F0F0F0 ")).toBe("#f0f0f0");
  for (const value of ["fff", "#fffffff", "##ffffff", "12345z", null, "red", "#123456;"]) {
    expect(normalizeHex(value)).toBeNull();
  }
});

test("blocked device storage never prevents startup", () => {
  const get = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw Error(); });
  const set = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw Error(); });
  try {
    expect(readTheme()).toEqual(defaults);
    expect(saveTheme(defaults)).toBe(false);
  } finally {
    get.mockRestore();
    set.mockRestore();
  }
});
