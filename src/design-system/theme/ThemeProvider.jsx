import { createContext, useContext, useLayoutEffect, useState } from "react";
import { readTheme, saveTheme } from "./preferences";
import { applyTheme } from "./palette";

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }) {
  const [saved, setSaved] = useState(readTheme);
  const [draft, preview] = useState(null);
  const theme = draft ?? saved;

  useLayoutEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = () => applyTheme(theme, media?.matches);
    sync();
    if (theme.mode !== "system" || !media) return undefined;
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [theme]);

  function commit() {
    setSaved(theme);
    preview(null);
    return saveTheme(theme);
  }

  return (
    <ThemeContext.Provider value={{ theme, preview, commit }}>
      {children}
    </ThemeContext.Provider>
  );
}
