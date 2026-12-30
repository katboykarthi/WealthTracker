import { createContext, useContext, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { revealThemeFromPoint } from "../motion/viewTransition";
import { backdropModes, defaultBackdrop, readPrivacyBlur, readTheme, savePrivacyBlur, saveTheme } from "./preferences";
import { applyTheme } from "./palette";

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function runReveal(origin, update) {
  if (!origin) {
    update();
    return;
  }
  revealThemeFromPoint(origin, () => flushSync(update));
}

export function ThemeProvider({ children }) {
  const [saved, setSaved] = useState(readTheme);
  const [draft, preview] = useState(null);
  const [privacyBlur, setPrivacyBlurState] = useState(readPrivacyBlur);
  const theme = draft ?? saved;

  useLayoutEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = () => applyTheme(theme, media?.matches);
    sync();
    if (theme.mode !== "system" || !media) return undefined;
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [theme]);

  function setBackdrop(next, origin) {
    const backdrop = backdropModes.includes(next) ? next : defaultBackdrop;
    const updated = { ...saved, backdrop };
    const apply = () => {
      setSaved(previous => ({ ...previous, backdrop }));
      preview(previous => previous ? { ...previous, backdrop } : null);
    };
    if (origin) runReveal(origin, apply);
    else apply();
    return saveTheme(updated);
  }

  function setPrivacyBlur(next) {
    setPrivacyBlurState(Boolean(next));
    savePrivacyBlur(Boolean(next));
  }

  function commit(origin) {
    const apply = () => {
      setSaved(theme);
      preview(null);
    };
    runReveal(origin, apply);
    return saveTheme(theme);
  }

  return (
    <ThemeContext.Provider value={{
      theme,
      preview,
      commit,
      backdrop: theme.backdrop,
      setBackdrop,
      privacyBlur,
      setPrivacyBlur,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}
