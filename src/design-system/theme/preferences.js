export const seeds = {
  sage: "#386a42",
  lavender: "#66558f",
  ocean: "#006782",
  peach: "#9a4520",
};
export const modes = ["system", "light", "dark", "amoled"];
export const defaults = { mode: "system", accent: "sage", customAccent: seeds.sage, systemFont: false };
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
    return {
      mode: modes.includes(mode) ? mode : defaults.mode,
      accent: Object.hasOwn(seeds, accent) || (accent === "custom" && custom) ? accent : defaults.accent,
      customAccent: custom || defaults.customAccent,
      systemFont: get("systemFont") === "true",
    };
  } catch {
    return defaults;
  }
}

export function saveTheme(theme) {
  try {
    for (const key of Object.keys(defaults)) {
      localStorage.setItem(prefix + key, String(theme[key]));
    }
    return true;
  } catch {
    return false;
  }
}
