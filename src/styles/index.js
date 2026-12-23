// Material 3 Expressive design tokens shared by every screen. Components use
// semantic roles rather than carrying a palette of one-off colours.
const palettes = {
  sage: {
    light: { primary: "#386a42", onPrimary: "#ffffff", primaryContainer: "#b9f2bf", onPrimaryContainer: "#00210d", secondary: "#526350", secondaryContainer: "#d5e8d0", tertiary: "#38656a", tertiaryContainer: "#bbeaf0" },
    dark: { primary: "#9dd5a2", onPrimary: "#073914", primaryContainer: "#20512b", onPrimaryContainer: "#b9f2bf", secondary: "#bacbb5", secondaryContainer: "#3b4b3a", tertiary: "#a0ced4", tertiaryContainer: "#1f4d52" },
  },
  lavender: {
    light: { primary: "#66558f", onPrimary: "#ffffff", primaryContainer: "#eadfff", onPrimaryContainer: "#210b48", secondary: "#625b70", secondaryContainer: "#e8def8", tertiary: "#7e525f", tertiaryContainer: "#ffd9e2" },
    dark: { primary: "#d1bbff", onPrimary: "#37205f", primaryContainer: "#4e3b76", onPrimaryContainer: "#eadfff", secondary: "#cbc2d5", secondaryContainer: "#4a4454", tertiary: "#f0b8c7", tertiaryContainer: "#633b48" },
  },
  ocean: {
    light: { primary: "#006782", onPrimary: "#ffffff", primaryContainer: "#bce9ff", onPrimaryContainer: "#001f2a", secondary: "#4e626b", secondaryContainer: "#d1e6f1", tertiary: "#5b5b7d", tertiaryContainer: "#e1e0ff" },
    dark: { primary: "#69d2f7", onPrimary: "#003548", primaryContainer: "#004d65", onPrimaryContainer: "#bce9ff", secondary: "#b5cad4", secondaryContainer: "#354a53", tertiary: "#c4c3eb", tertiaryContainer: "#434365" },
  },
  peach: {
    light: { primary: "#9a4520", onPrimary: "#ffffff", primaryContainer: "#ffdbcc", onPrimaryContainer: "#351000", secondary: "#765747", secondaryContainer: "#ffdccb", tertiary: "#705c20", tertiaryContainer: "#fae693" },
    dark: { primary: "#ffb596", onPrimary: "#5b1b00", primaryContainer: "#7b2e0b", onPrimaryContainer: "#ffdbcc", secondary: "#e7beab", secondaryContainer: "#5d4032", tertiary: "#ddca78", tertiaryContainer: "#554a09" },
  },
};

const neutral = {
  light: { background: "#f9faf5", surface: "#f9faf5", surfaceDim: "#d9dad5", surfaceBright: "#f9faf5", surfaceContainerLowest: "#ffffff", surfaceContainerLow: "#f3f4ef", surfaceContainer: "#edeee9", surfaceContainerHigh: "#e7e8e3", surfaceContainerHighest: "#e1e2dd", onSurface: "#1a1c19", onSurfaceVariant: "#43483f", outline: "#73796e", outlineVariant: "#c3c8bc", error: "#ba1a1a", errorContainer: "#ffdad6", onError: "#ffffff", onErrorContainer: "#410002" },
  dark: { background: "#121411", surface: "#121411", surfaceDim: "#121411", surfaceBright: "#383a35", surfaceContainerLowest: "#0c0f0c", surfaceContainerLow: "#1a1c19", surfaceContainer: "#1e201d", surfaceContainerHigh: "#282b27", surfaceContainerHighest: "#333531", onSurface: "#e2e3dd", onSurfaceVariant: "#c3c8bc", outline: "#8d9387", outlineVariant: "#43483f", error: "#ffb4ab", errorContainer: "#93000a", onError: "#690005", onErrorContainer: "#ffdad6" },
  amoled: { background: "#000000", surface: "#000000", surfaceDim: "#000000", surfaceBright: "#2b2e29", surfaceContainerLowest: "#000000", surfaceContainerLow: "#0b0d0a", surfaceContainer: "#111310", surfaceContainerHigh: "#1b1e1a", surfaceContainerHighest: "#252824", onSurface: "#e6e6e0", onSurfaceVariant: "#c5c9bd", outline: "#90968a", outlineVariant: "#444940", error: "#ffb4ab", errorContainer: "#93000a", onError: "#690005", onErrorContainer: "#ffdad6" },
};

export const THEME_ACCENTS = Object.keys(palettes);
export const THEME_MODES = ["system", "light", "dark", "amoled"];
export const fontFamily = "Roboto Flex, Roboto, Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
export const serifFontFamily = fontFamily;
export const heroGradient = "var(--hero-gradient)";
export const onboardingGradient = "var(--md-sys-color-surface)";

export const buttonStyles = {
  primary: { background: "var(--md-sys-color-primary)", color: "var(--md-sys-color-on-primary)", border: "1px solid transparent", borderRadius: "999px", padding: "12px 22px", minHeight: 44, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
  secondary: { background: "var(--md-sys-color-secondary-container)", color: "var(--md-sys-color-on-secondary-container)", border: "1px solid transparent", borderRadius: "999px", padding: "10px 18px", minHeight: 40, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
  danger: { background: "var(--md-sys-color-error-container)", color: "var(--md-sys-color-on-error-container)", border: "1px solid transparent", borderRadius: "999px", padding: "10px 18px", minHeight: 40, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "none", transition: "transform var(--motion-short) var(--motion-emphasized), background var(--motion-short) ease" },
};

export const cardStyle = { background: "var(--md-sys-color-surface-container-low)", border: "1px solid var(--md-sys-color-outline-variant)", borderRadius: 24, color: "var(--md-sys-color-on-surface)", boxShadow: "var(--elevation-1)" };
export const inputStyle = { width: "100%", minHeight: 48, padding: "0 14px", borderRadius: 12, border: "1px solid var(--md-sys-color-outline)", fontSize: 14, color: "var(--md-sys-color-on-surface)", background: "var(--md-sys-color-surface-container-highest)", outline: "none", boxSizing: "border-box", fontFamily: "inherit", transition: "border-color var(--motion-short) ease, box-shadow var(--motion-short) ease" };
export const labelStyle = { display: "block", fontWeight: 650, color: "var(--md-sys-color-on-surface-variant)", fontSize: 13, marginBottom: 7 };

export const darkModeColors = { background: neutral.dark.background, text: neutral.dark.onSurface, border: neutral.dark.outlineVariant };
export const lightModeColors = { background: neutral.light.background, text: neutral.light.onSurface, border: neutral.light.outlineVariant };
export const colors = { success: "#176b3a", error: "#ba1a1a", warning: "#815500", info: "#00658a", primary: "#386a42" };

function getStoredTheme() {
  if (typeof window === "undefined") return { mode: "system", accent: "sage", customAccent: "" };
  try {
    return { mode: localStorage.getItem("wealthtracker.theme.mode") || "system", accent: localStorage.getItem("wealthtracker.theme.accent") || "sage", customAccent: localStorage.getItem("wealthtracker.theme.customAccent") || "" };
  } catch { return { mode: "system", accent: "sage", customAccent: "" }; }
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return { r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16) };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

function mix(first, second, amount) {
  const a = hexToRgb(first);
  const b = hexToRgb(second);
  return rgbToHex({ r: a.r + (b.r - a.r) * amount, g: a.g + (b.g - a.g) * amount, b: a.b + (b.b - a.b) * amount });
}

function isLight(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 155;
}

function createCustomTones(accent, mode, base) {
  const isLightMode = mode === "light";
  const container = isLightMode ? mix(accent, "#ffffff", 0.82) : mix(accent, "#000000", 0.54);
  const secondaryContainer = isLightMode ? mix(accent, "#ffffff", 0.9) : mix(accent, "#000000", 0.72);
  return {
    primary: accent,
    onPrimary: isLight(accent) ? "#102018" : "#ffffff",
    primaryContainer: container,
    onPrimaryContainer: isLight(container) ? "#102018" : "#ffffff",
    secondaryContainer,
    tertiaryContainer: isLightMode ? mix(accent, "#e8f5ff", 0.76) : mix(accent, "#001f2a", 0.64),
    secondary: base.secondary,
    tertiary: base.tertiary,
  };
}

export function applyTheme(nextTheme = {}) {
  if (typeof document === "undefined") return getStoredTheme();
  const selected = { ...getStoredTheme(), ...nextTheme };
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches;
  const resolvedMode = selected.mode === "system" ? (prefersDark ? "dark" : "light") : selected.mode;
  const neutralPalette = neutral[resolvedMode] || neutral.dark;
  const accentPalette = palettes[selected.accent] || palettes.sage;
  let tonalAccent = accentPalette[resolvedMode === "light" ? "light" : "dark"];
  if (selected.accent === "custom" && /^#[0-9a-f]{6}$/i.test(selected.customAccent)) {
    tonalAccent = createCustomTones(selected.customAccent, resolvedMode, tonalAccent);
  }
  const root = document.documentElement;
  const values = { ...neutralPalette, ...tonalAccent, onSecondaryContainer: neutralPalette.onSurface };
  const roleNames = { background: "background", surface: "surface", surfaceDim: "surface-dim", surfaceBright: "surface-bright", surfaceContainerLowest: "surface-container-lowest", surfaceContainerLow: "surface-container-low", surfaceContainer: "surface-container", surfaceContainerHigh: "surface-container-high", surfaceContainerHighest: "surface-container-highest", onSurface: "on-surface", onSurfaceVariant: "on-surface-variant", outline: "outline", outlineVariant: "outline-variant", error: "error", errorContainer: "error-container", onError: "on-error", onErrorContainer: "on-error-container", primary: "primary", onPrimary: "on-primary", primaryContainer: "primary-container", onPrimaryContainer: "on-primary-container", secondary: "secondary", secondaryContainer: "secondary-container", onSecondaryContainer: "on-secondary-container", tertiary: "tertiary", tertiaryContainer: "tertiary-container" };
  Object.entries(roleNames).forEach(([key, role]) => { if (values[key]) root.style.setProperty(`--md-sys-color-${role}`, values[key]); });
  const accent = selected.accent === "custom" && /^#[0-9a-f]{6}$/i.test(selected.customAccent) ? selected.customAccent : values.primary;
  root.style.setProperty("--md-sys-color-primary", accent);
  root.style.setProperty("--primary", accent);
  root.style.setProperty("--accent-dark", values.primaryContainer);
  root.style.setProperty("--bg", values.background);
  root.style.setProperty("--sidebar-bg", values.surfaceContainer);
  root.style.setProperty("--card-bg", values.surfaceContainerLow);
  root.style.setProperty("--card-border", values.outlineVariant);
  root.style.setProperty("--border", values.outlineVariant);
  root.style.setProperty("--input-bg", values.surfaceContainerHighest);
  root.style.setProperty("--input-border", values.outline);
  root.style.setProperty("--text-color", values.onSurface);
  root.style.setProperty("--heading-color", values.onSurface);
  root.style.setProperty("--muted", values.onSurfaceVariant);
  root.style.setProperty("--error", values.error);
  root.style.setProperty("--btn-bg", accent);
  root.style.setProperty("--btn-text", values.onPrimary);
  root.style.setProperty("--hero-gradient", `linear-gradient(135deg, ${values.primaryContainer} 0%, ${values.tertiaryContainer} 100%)`);
  root.dataset.theme = resolvedMode;
  root.dataset.themePreference = selected.mode;
  root.dataset.accent = selected.accent;
  root.style.colorScheme = resolvedMode === "light" ? "light" : "dark";
  return { ...selected, resolvedMode };
}
