import { createContext, useEffect, useState } from "react";
import { Button } from "../../design-system/components/Controls";

const INSTALL_AUTO_HIDE_MS = 10000;

export const ShellContext = createContext({});

export default function ShellStatus({ children }) {
  const [installed, setInstalled] = useState(() =>
    Boolean(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone));
  const [online, setOnline] = useState(navigator.onLine);
  const [waiting, setWaiting] = useState(null);
  const [install, setInstall] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [installHidden, setInstallHidden] = useState(false);

  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    const prompt = event => {
      event.preventDefault();
      setInstall(event);
      setInstallHidden(false);
    };
    const complete = () => { setInstalled(true); setInstall(null); };
    window.addEventListener("appinstalled", complete);
    window.addEventListener("offline", connection);
    window.addEventListener("online", connection);
    window.addEventListener("beforeinstallprompt", prompt);
    let active = true;
    if (process.env.NODE_ENV === "production" && process.env.PUBLIC_URL && "serviceWorker" in navigator) {
      const base = new URL(process.env.PUBLIC_URL + "/", window.location.href);
      if (base.origin === window.location.origin) navigator.serviceWorker.register(new URL("shell-worker.js", base),
        { scope: base.href, updateViaCache: "none" }).then(registration => {
        function check() {
          if (active && registration.waiting && navigator.serviceWorker.controller) {
            setWaiting(registration.waiting);
            setHidden(false);
          }
        }
        const track = () => registration.installing?.addEventListener("statechange", check);
        registration.addEventListener("updatefound", track);
        track();
        check();
      }).catch(() => { /* The online app can still run when storage is unavailable. */ });
    }
    return () => {
      active = false;
      window.removeEventListener("appinstalled", complete);
      window.removeEventListener("offline", connection);
      window.removeEventListener("online", connection);
      window.removeEventListener("beforeinstallprompt", prompt);
    };
  }, []);

  const showInstallOnly = online && !waiting && Boolean(install) && !installHidden;

  useEffect(() => {
    if (!showInstallOnly) return undefined;
    const timer = setTimeout(() => setInstallHidden(true), INSTALL_AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [showInstallOnly, install]);

  const showBanner = !online || (!hidden && Boolean(waiting));

  function accept() {
    if (waiting) {
      if (!window.confirm("Reload for the update? Finish saving changes first.")) return;
      navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
      waiting.postMessage("activate-update");
    } else if (install) {
      install.prompt();
      setInstall(null);
    }
  }

  const controls = {
    installed,
    installable: Boolean(install && !waiting),
    updateReady: Boolean(waiting),
    disabled: !online,
    onInstall: install && !waiting ? accept : undefined,
    onDismissInstall: () => { setInstall(null); setInstallHidden(true); },
    onApplyUpdate: waiting && online ? accept : undefined,
  };

  return (
    <ShellContext.Provider value={controls}>
      {children}
      {showBanner && (
        <aside role="status" style={{
          position: "fixed",
          insetInline: "1rem",
          insetBlockEnd: "calc(6rem + env(safe-area-inset-bottom, 0px))",
          zIndex: 250,
          marginInline: "auto",
          maxInlineSize: "30rem",
          padding: "1rem",
          borderRadius: "var(--radius-md)",
          boxShadow: "var(--elevation-2)",
          background: "var(--md-sys-color-inverse-surface, #2d312c)",
          color: "var(--md-sys-color-inverse-on-surface, #f1f1eb)",
        }}>
          {!online ? "Offline. Reconnect to load and save financial records." : (
            <div className="wt-form-row">
              <Button onClick={accept}>Update available</Button>
              <Button variant="tonal" onClick={() => setHidden(true)}>Later</Button>
            </div>
          )}
        </aside>
      )}
      {showInstallOnly && (
        <button
          type="button"
          className="wt-install-link"
          onClick={accept}
          style={{
            position: "fixed",
            insetInline: 0,
            insetBlockEnd: "calc(6.25rem + env(safe-area-inset-bottom, 0px))",
            zIndex: 250,
            marginInline: "auto",
            inlineSize: "fit-content",
            border: "none",
            background: "transparent",
            padding: "4px 8px",
            minBlockSize: "auto",
            minInlineSize: "auto",
            fontSize: "0.75rem",
            fontWeight: 600,
            lineHeight: 1.2,
            letterSpacing: "0.01em",
            color: "var(--md-sys-color-primary)",
            textDecoration: "underline",
            textUnderlineOffset: "2px",
            cursor: "pointer",
          }}
        >
          Install WealthTracker
        </button>
      )}
    </ShellContext.Provider>
  );
}
