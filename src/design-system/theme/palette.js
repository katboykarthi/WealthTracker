import { argbFromHex, Hct, hexFromArgb, TonalPalette } from "@material/material-color-utilities";
import { backdropModes, defaultBackdrop, seedOf } from "./preferences";

// Based on Tonal Spot. Keep greys neutral and reserve separate hues for financial meaning.
// Each palette can supply any HCT tone from 0 to 100.
function palette(hue, chroma) {
  const tones = TonalPalette.fromHueAndChroma(hue % 360, chroma);
  return tone => hexFromArgb(tones.tone(tone));
}

// Obsidian-Slate Glassmorphism semantic hues in HCT (mint green, amber, soft coral, teal/cyan).
const semantic = {
  success: palette(157.6, 51),
  warning: palette(70.5, 58),
  error: palette(18.1, 46),
  info: palette(213.1, 52),
};

const PASSBOOK_CHART_HUES = [298.1, 157.6, 213.1, 281.5, 18.1, 70.5, 178, 260, 32, 224];

export function createRoles(seed, mode) {
  const { hue, chroma } = Hct.fromInt(argbFromHex(seed));
  const neutralSeed = chroma < 4;
  const tonal = (offset, intensity) => palette(hue + offset, neutralSeed ? 0 : intensity);
  const neutral = tonal(0, 6);
  const variant = tonal(0, 8);
  const dark = mode !== "light";
  const black = mode === "amoled";
  const surface = neutral(black ? 0 : dark ? 3 : 97);
  const roles = {
    background: surface,
    surface,
    surfaceDim: dark ? surface : neutral(87),
    surfaceBright: dark ? neutral(black ? 19 : 22) : surface,
    surfaceContainerLowest: neutral(black ? 0 : dark ? 2 : 100),
    surfaceContainerLow: neutral(black ? 4 : dark ? 6 : 95),
    surfaceContainer: neutral(black ? 7 : dark ? 9 : 92),
    surfaceContainerHigh: neutral(black ? 11 : dark ? 13 : 89),
    surfaceContainerHighest: neutral(black ? 15 : dark ? 18 : 86),
    onSurface: neutral(dark ? 95 : 10),
    onSurfaceVariant: variant(dark ? 78 : 30),
    outline: variant(dark ? 62 : 44),
    outlineVariant: variant(dark ? 30 : 78),
    inverseSurface: neutral(dark ? 92 : 18),
    inverseOnSurface: neutral(dark ? 16 : 96),
  };

  const primary = tonal(0, 50);
  const secondaryOffset = hue >= 240 && hue <= 330 ? 280 : 140;
  const families = { primary, secondary: tonal(secondaryOffset, 28), tertiary: tonal(48, 36), ...semantic };
  for (const [name, tone] of Object.entries(families)) {
    const on = "on" + name[0].toUpperCase() + name.slice(1);
    // Keep mint green (#86efac) / soft coral (#fca5a5) dark tones crisp with >= 4.5:1 text contrast.
    roles[name] = tone(dark ? 82 : 32);
    roles[on] = tone(dark ? 14 : 100);
    roles[name + "Container"] = tone(dark ? 24 : 90);
    roles[on + "Container"] = tone(dark ? 92 : 14);
  }
  roles.inversePrimary = primary(dark ? 32 : 82);
  // Lead charts with muted lavender (#a78bfa) -> mint green (#86efac) -> cyan -> indigo -> coral -> amber.
  for (let i = 0; i < 10; i++) {
    const chartHue = PASSBOOK_CHART_HUES[i];
    roles["chart" + i] = palette(chartHue, 52)(dark ? 72 + 10 * (i % 2) : 40 + 10 * (i % 2));
  }
  return roles;
}

const MATTE_BACKGROUNDS = {
  light: "#f4f4f5",
  dark: "#121214",
  amoled: "#000000",
};

// Warm Rose-Espresso Glass palette tuned for WCAG AA (>= 4.5:1) contrast on cream frosted surfaces.
const ROSE_ROLES = {
  background: "#e7d4cb",
  surface: "#efe1da",
  surfaceDim: "#dcc5ba",
  surfaceBright: "#fbf5f1",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#f6ece6",
  surfaceContainer: "#efe2db",
  surfaceContainerHigh: "#e6d4cb",
  surfaceContainerHighest: "#dbc6bc",
  onSurface: "#2b1d1b",
  onSurfaceVariant: "#5b4440",
  outline: "#7b5f5a",
  outlineVariant: "#cab4aa",
  inverseSurface: "#352220",
  inverseOnSurface: "#fff7f3",
  inversePrimary: "#ffb3b8",
  primary: "#8f2d3b",
  onPrimary: "#ffffff",
  primaryContainer: "#f7d9dc",
  onPrimaryContainer: "#4a141c",
  secondary: "#7f463a",
  onSecondary: "#ffffff",
  secondaryContainer: "#ebd0c8",
  onSecondaryContainer: "#431f18",
  tertiary: "#6c4f28",
  onTertiary: "#ffffff",
  tertiaryContainer: "#f2e4d0",
  onTertiaryContainer: "#33220a",
  success: "#146c43",
  onSuccess: "#ffffff",
  successContainer: "#d5eee0",
  onSuccessContainer: "#07341f",
  warning: "#8a4b08",
  onWarning: "#ffffff",
  warningContainer: "#f9e3c6",
  onWarningContainer: "#3f2000",
  error: "#b42318",
  onError: "#ffffff",
  errorContainer: "#f9d7d4",
  onErrorContainer: "#520d08",
  info: "#0f6478",
  onInfo: "#ffffff",
  infoContainer: "#d2ecf2",
  onInfoContainer: "#042f39",
  chart0: "#8f2d3b",
  chart1: "#146c43",
  chart2: "#c26b5c",
  chart3: "#6c4f28",
  chart4: "#0f6478",
  chart5: "#7b3f61",
  chart6: "#b35c1e",
  chart7: "#4a1c22",
  chart8: "#3d6b59",
  chart9: "#9c4a55",
};

export function applyTheme(theme, darkSystem) {
  const mode = theme.mode === "system" ? (darkSystem ? "dark" : "light") : theme.mode;
  const backdrop = backdropModes.includes(theme.backdrop) ? theme.backdrop : defaultBackdrop;
  const isRose = backdrop === "rose";
  const roles = isRose ? ROSE_ROLES : createRoles(seedOf(theme), mode);
  if (backdrop === "matte") {
    roles.background = MATTE_BACKGROUNDS[mode] || MATTE_BACKGROUNDS.dark;
  }
  const root = document.documentElement;
  for (const [name, value] of Object.entries(roles)) {
    const token = name.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
    root.style.setProperty("--md-sys-color-" + token, value);
  }
  root.dataset.theme = mode;
  root.dataset.themePreference = theme.mode;
  root.dataset.accent = theme.accent;
  root.dataset.backdrop = backdrop;
  root.dataset.font = theme.systemFont ? "system" : "roboto";
  root.style.colorScheme = isRose || mode === "light" ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", roles.background);
}
