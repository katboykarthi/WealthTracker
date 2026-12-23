import { argbFromHex, Hct, hexFromArgb, TonalPalette } from "@material/material-color-utilities";
import { seedOf } from "./preferences";

// Based on Tonal Spot. Keep greys neutral and reserve separate hues for financial meaning.
// Each palette can supply any HCT tone from 0 to 100.
function palette(hue, chroma) {
  const tones = TonalPalette.fromHueAndChroma(hue % 360, chroma);
  return tone => hexFromArgb(tones.tone(tone));
}

const semantic = {
  success: palette(149, 52),
  warning: palette(76, 52),
  error: palette(25, 84),
  info: palette(238, 48),
};

export function createRoles(seed, mode) {
  const { hue, chroma } = Hct.fromInt(argbFromHex(seed));
  const neutralSeed = chroma < 4;
  const tonal = (offset, intensity) => palette(hue + offset, neutralSeed ? 0 : intensity);
  const neutral = tonal(0, 6);
  const variant = tonal(0, 8);
  const dark = mode !== "light";
  const black = mode === "amoled";
  const surface = neutral(black ? 0 : dark ? 6 : 98);
  const roles = {
    background: surface,
    surface,
    surfaceDim: dark ? surface : neutral(87),
    surfaceBright: dark ? neutral(black ? 19 : 24) : surface,
    surfaceContainerLowest: neutral(black ? 0 : dark ? 4 : 100),
    surfaceContainerLow: neutral(black ? 4 : dark ? 10 : 96),
    surfaceContainer: neutral(black ? 7 : dark ? 12 : 94),
    surfaceContainerHigh: neutral(black ? 11 : dark ? 17 : 92),
    surfaceContainerHighest: neutral(black ? 15 : dark ? 22 : 90),
    onSurface: neutral(dark ? 92 : 10),
    onSurfaceVariant: variant(dark ? 81 : 30),
    outline: variant(dark ? 66 : 46),
    outlineVariant: variant(dark ? 32 : 80),
    inverseSurface: neutral(dark ? 90 : 20),
    inverseOnSurface: neutral(dark ? 18 : 96),
  };

  const primary = tonal(0, 36);
  const families = { primary, secondary: tonal(0, 16), tertiary: tonal(60, 24), ...semantic };
  for (const [name, tone] of Object.entries(families)) {
    const on = "on" + name[0].toUpperCase() + name.slice(1);
    // A darker light-mode foreground keeps small accent labels legible on raised surfaces.
    roles[name] = tone(dark ? 82 : 34);
    roles[on] = tone(dark ? 18 : 100);
    roles[name + "Container"] = tone(dark ? 30 : 90);
    roles[on + "Container"] = tone(dark ? 92 : 16);
  }
  roles.inversePrimary = primary(dark ? 34 : 82);
  // Rotate hues for adjacent chart segments. Keep legend labels and values visible as well.
  for (let i = 0; i < 10; i++) {
    roles["chart" + i] = palette(hue + 137.5 * i, 44)(dark ? 72 + 10 * (i % 2) : 40 + 10 * (i % 2));
  }
  return roles;
}

export function applyTheme(theme, darkSystem) {
  const mode = theme.mode === "system" ? (darkSystem ? "dark" : "light") : theme.mode;
  const roles = createRoles(seedOf(theme), mode);
  const root = document.documentElement;
  for (const [name, value] of Object.entries(roles)) {
    const token = name.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
    root.style.setProperty("--md-sys-color-" + token, value);
  }
  root.dataset.theme = mode;
  root.dataset.themePreference = theme.mode;
  root.dataset.accent = theme.accent;
  root.dataset.font = theme.systemFont ? "system" : "roboto";
  root.style.colorScheme = mode === "light" ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", roles.background);
}
