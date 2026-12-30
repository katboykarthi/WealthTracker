import { createContext, useContext, useLayoutEffect, useState } from "react";
import { readBackdrop, readPrivacyBlur, readTheme, saveBackdrop, savePrivacyBlur, saveTheme } from "./preferences";
import { applyTheme } from "./palette";

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }) {
  const [saved, setSaved] = useState(readTheme);
  const [draft, preview] = useState(null);
  const [backdrop, setBackdropState] = useState(readBackdrop);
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

  useLayoutEffect(() => {
    document.documentElement.dataset.backdrop = backdrop;
  }, [backdrop]);

  function setBackdrop(next) {
    setBackdropState(next);
    saveBackdrop(next);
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
    import("../motion/gsapMotion")
      .then(({ revealThemeFromPoint }) => revealThemeFromPoint(origin, apply))
      .catch(apply);
    return saveTheme(theme);
  }

  return (
    <ThemeContext.Provider value={{ theme, preview, commit, backdrop, setBackdrop, privacyBlur, setPrivacyBlur }}>
      {children}
    </ThemeContext.Provider>
  );
}
