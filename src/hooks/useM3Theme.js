import { useEffect, useState } from "react";
import { applyTheme } from "../styles";

const storageKeys = {
  mode: "wealthtracker.theme.mode",
  accent: "wealthtracker.theme.accent",
  customAccent: "wealthtracker.theme.customAccent",
};

function readPreference() {
  try {
    return {
      mode: localStorage.getItem(storageKeys.mode) || "system",
      accent: localStorage.getItem(storageKeys.accent) || "sage",
      customAccent: localStorage.getItem(storageKeys.customAccent) || "#386a42",
    };
  } catch {
    return { mode: "system", accent: "sage", customAccent: "#386a42" };
  }
}

export function useM3Theme() {
  const [theme, setTheme] = useState(readPreference);

  useEffect(() => {
    applyTheme(theme);
    try {
      Object.entries(storageKeys).forEach(([key, storageKey]) => localStorage.setItem(storageKey, theme[key]));
    } catch {
      // Theme selection is an enhancement; it must not interrupt finance data access.
    }
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media || theme.mode !== "system") return undefined;
    const syncSystemTheme = () => applyTheme(theme);
    media.addEventListener?.("change", syncSystemTheme);
    return () => media.removeEventListener?.("change", syncSystemTheme);
  }, [theme]);

  return { theme, setTheme };
}
