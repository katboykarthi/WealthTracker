export const seeds = {
  sage: "#86efac",
  lavender: "#a78bfa",
  ocean: "#22d3ee",
  peach: "#f59e0b",
};
export const modes = ["system", "light", "dark", "amoled"];
export const backdropModes = ["pixel-live", "night-window", "teal-brass", "rose", "market-grid", "matte"];
export const backdropCapabilities = {
  "pixel-live": { modes: ["system", "light", "dark", "amoled"], supportsPalette: true },
  "night-window": { modes: ["system", "light", "dark", "amoled"], supportsPalette: true },
  "teal-brass": { modes: ["system", "light", "dark", "amoled"], supportsPalette: true },
  rose: { modes: [], supportsPalette: false },
  "market-grid": { modes: ["system", "light", "dark", "amoled"], supportsPalette: true },
  matte: { modes: ["system", "light", "dark", "amoled"], supportsPalette: true },
};
export const defaultBackdrop = "pixel-live";
export const defaults = {
  mode: "dark",
  accent: "sage",
  customAccent: seeds.sage,
  systemFont: false,
  backdrop: defaultBackdrop,
};
const prefix = "wealthtracker.theme.";

export function normalizeHex(value) {
  const hex = typeof value === "string" && value.trim().match(/^#?([0-9a-f]{6})$/i);
  return hex ? "#" + hex[1].toLowerCase() : null;
}

export function seedOf(theme) {
  return theme.accent === "custom" ? theme.customAccent : seeds[theme.accent];
}

// Keep the original keys so an existing install and a rollback both understand the selection.
export function readTheme() {
  try {
    const get = key => localStorage.getItem(prefix + key);
    const mode = get("mode");
    const accent = get("accent");
    const custom = normalizeHex(get("customAccent"));
    const backdrop = get("backdrop");
    return {
      mode: modes.includes(mode) ? mode : defaults.mode,
      accent: Object.hasOwn(seeds, accent) || (accent === "custom" && custom) ? accent : defaults.accent,
      customAccent: custom || defaults.customAccent,
      systemFont: get("systemFont") === "true",
      backdrop: backdropModes.includes(backdrop) ? backdrop : defaults.backdrop,
    };
  } catch {
    return defaults;
  }
}

export function saveTheme(theme) {
  try {
    for (const key of Object.keys(defaults)) {
      const value = key === "backdrop" && !backdropModes.includes(theme[key])
        ? defaults.backdrop
        : theme[key];
      localStorage.setItem(prefix + key, String(value));
    }
    return true;
  } catch {
    return false;
  }
}

export function readBackdrop() {
  try {
    const value = localStorage.getItem(prefix + "backdrop");
    return backdropModes.includes(value) ? value : defaultBackdrop;
  } catch {
    return defaultBackdrop;
  }
}

export function saveBackdrop(value) {
  if (!backdropModes.includes(value)) return false;
  try {
    localStorage.setItem(prefix + "backdrop", value);
    return true;
  } catch {
    return false;
  }
}

export function readPrivacyBlur() {
  try {
    return localStorage.getItem(prefix + "blur") === "true";
  } catch {
    return false;
  }
}

export function savePrivacyBlur(enabled) {
  try {
    localStorage.setItem(prefix + "blur", String(Boolean(enabled)));
    return true;
  } catch {
    return false;
  }
}
