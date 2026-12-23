import { useEffect } from "react";
import { applyTheme } from "../styles";

export const auroraStyles = {};

export function useAppShellTheme(phase) {
  useEffect(() => {
    applyTheme();
    const html = document.documentElement;
    const rootEl = document.getElementById("root");

    if (phase === "app") {
      html.style.height = "100%";
      html.style.overflow = "hidden";
      html.style.overscrollBehavior = "none";

      document.body.style.height = "100%";
      document.body.style.margin = "0";
      document.body.style.overflow = "hidden";
      document.body.style.overscrollBehavior = "none";

      if (rootEl) {
        rootEl.style.height = "100%";
        rootEl.style.overflow = "hidden";
        rootEl.style.overscrollBehavior = "none";
      }
    } else {
      html.style.height = "";
      html.style.overflow = "";
      html.style.overscrollBehavior = "";

      document.body.style.height = "";
      document.body.style.margin = "0";
      document.body.style.overflow = "";
      document.body.style.overscrollBehavior = "";

      if (rootEl) {
        rootEl.style.height = "";
        rootEl.style.overflow = "";
        rootEl.style.overscrollBehavior = "";
      }
    }

    document.body.style.background = "var(--md-sys-color-background)";
    document.body.style.color = "var(--md-sys-color-on-surface)";
  }, [phase]);
}
