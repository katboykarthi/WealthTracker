import { useId } from "react";
import { Button } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./specialist-assets.css";

const SAFE_GUIDE_ICONS = new Set([
  "upload", "timeline", "restore", "help", "info", "warning", "lock", "verified",
  "download", "receipt", "wallet", "calendar", "description", "refresh", "shield",
  "category", "payments", "search", "savings", "metal", "bonds", "home",
]);

// Presentation only: browser install capability and service-worker update state come from Core.
// Matches docs/UI_CONTRACTS.md#screen-contracts row 39 (Help and installation).
export function HelpAndInstallPanel({
  installable = false,
  installed = false,
  dismissed = false,
  pending = false,
  disabled = false,
  offline = false,
  offlineReady = false,
  updateReady = false,
  guides = [],
  onInstall,
  onDismissInstall,
  onApplyUpdate,
}) {
  const headingId = useId();
  const safeGuides = Array.isArray(guides) ? guides.filter(Boolean) : [];
  const locked = disabled || pending;
  const idCounts = safeGuides.reduce((counts, g) => {
    const key = String(g.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());
  const statusPill = installed
    ? { label: "Installed", icon: "checkCircle", tone: "success" }
    : dismissed
      ? { label: "Dismissed", icon: "cancel", tone: "neutral" }
      : installable
        ? { label: "Ready to install", icon: "download", tone: "info" }
        : { label: "Browser mode", icon: "info", tone: "neutral" };

  return (
    <section className="wt-wf-surface wt-sp-panel" aria-labelledby={headingId} aria-busy={pending || undefined}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Help &amp; app installation</h2>
          <span className="wt-caption">
            Install options appear only when supported by your browser. Local help covers imports, pricing and recovery.
          </span>
        </div>
        <StatusPill label={statusPill.label} icon={statusPill.icon} tone={statusPill.tone} />
      </div>

      {updateReady && (
        <StateNotice
          tone="info"
          icon="refresh"
          title="Update ready"
          message="A newer app shell is ready to activate. Reload to finish updating."
          actionLabel={onApplyUpdate ? "Reload to update" : undefined}
          onAction={onApplyUpdate}
          disabled={locked}
        />
      )}

      {offline && (
        <StateNotice
          tone="offline"
          title="Offline mode"
          message={offlineReady
            ? "The app shell is cached for offline reading. Cloud writes wait until reconnection."
            : "You are offline. Reconnect to sync changes or install updates."}
        />
      )}

      <div className="wt-sp-card">
        <div className="wt-wf-surface-header">
          <div className="wt-wf-heading-block">
            <strong>Install WealthTracker</strong>
            <span className="wt-caption">
              {installed
                ? "This app is already running as an installed app."
                : dismissed
                  ? "Install prompt dismissed for now. You can still install from your browser menu."
                  : installable
                    ? "Install for quick launch and an offline-capable app shell."
                    : "Automatic install prompt is unavailable in this browser. Use your browser menu to add to home screen if desired."}
            </span>
          </div>
          {!installed && !dismissed && installable && (
            <div className="wt-wf-actions">
              {onDismissInstall && (
                <Button variant="text" disabled={locked} onClick={onDismissInstall}>Not now</Button>
              )}
              {onInstall && (
                <Button variant="filled" icon={pending ? "sync" : "download"} disabled={locked} aria-busy={pending || undefined} onClick={onInstall}>
                  {pending ? "Opening…" : "Install app"}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {safeGuides.length > 0 && (
        <div className="wt-sp-panel">
          <h3 className="wt-wf-group-title">Quick guidance</h3>
          <ul className="wt-wf-group wt-wf-reset-list" aria-label="Quick help topics">
            {safeGuides.map((guide, idx) => {
              const rawKey = String(guide.id ?? "");
              const rowKey = idCounts.get(rawKey) > 1 || !rawKey
                ? `dup-${idx}-${rawKey || "guide"}`
                : rawKey;
              const safeIcon = SAFE_GUIDE_ICONS.has(guide.icon) ? guide.icon : "help";
              return (
                <li key={rowKey}>
                  <div className="wt-sp-guide">
                    <div className="wt-sp-guide-head">
                      <Icon name={safeIcon} size={20} />
                      <strong>{guide.title || "Help topic"}</strong>
                    </div>
                    {guide.summary && <span className="wt-caption">{guide.summary}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export default HelpAndInstallPanel;
