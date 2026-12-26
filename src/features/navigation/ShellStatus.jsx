import { useEffect, useState } from "react";
import { Button } from "../../design-system/components/Controls";

export default function ShellStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const [waiting, setWaiting] = useState(null);
  const [install, setInstall] = useState(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    const prompt = event => {
      event.preventDefault();
      setInstall(event);
    };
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
      window.removeEventListener("offline", connection);
      window.removeEventListener("online", connection);
      window.removeEventListener("beforeinstallprompt", prompt);
    };
  }, []);
  if (online && (hidden || (!waiting && !install))) return null;
  function accept() {
    if (waiting) {
      if (!window.confirm("Reload for the update? Finish saving changes first.")) return;
      navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
      waiting.postMessage("activate-update");
    } else {
      install.prompt();
      setInstall(null);
    }
  }
  return <aside role="status" style={{ position: "fixed", insetInline: "1rem", insetBlockEnd: "6rem",
    zIndex: 250, marginInline: "auto", maxInlineSize: "30rem", padding: "1rem", borderRadius: "1rem",
    background: "var(--md-sys-color-inverse-surface, #2d312c)", color: "var(--md-sys-color-inverse-on-surface, #f1f1eb)" }}>
    {!online ? "Offline. Reconnect to load and save financial records." : <div className="wt-form-row">
      <Button onClick={accept}>{waiting ? "Update available" : "Install WealthTracker"}</Button>
      <Button variant="tonal" onClick={() => setHidden(true)}>Later</Button>
    </div>}
  </aside>;
}
