import { useState } from "react";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, IconButton, TextField } from "../../design-system/components/Controls";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./pricing-recovery.css";

// Presentation only: session key storage, provider calls and consent enforcement stay in Core.
export function AutoPriceConsentCard({
  providerName = "Twelve Data",
  status = "off",
  sessionActive,
  sessionKey = "",
  keyError = "",
  onChangeSessionKey,
  onEnable,
  onRefresh,
  onDisable,
  listings = [],
  onToggleListing,
  missingListingsCount = 0,
  failedCount = 0,
  lastUpdatedLabel = "",
  statusMessage = "",
  offline = false,
  disabled = false,
  readOnly = false,
}) {
  const [revealKey, setRevealKey] = useState(false);
  const isActive = sessionActive ?? (status === "active" || status === "loading" || status === "rate_limited" || status === "stale");
  const isBusy = status === "loading";

  const pill = status === "loading" ? { label: "Refreshing…", icon: "sync", tone: "info" }
    : status === "active" ? { label: "Session active", icon: "checkCircle", tone: "success" }
      : status === "rate_limited" ? { label: "Rate limited", icon: "pending", tone: "warning" }
        : status === "stale" ? { label: "Stale quotes", icon: "history", tone: "warning" }
          : status === "error" ? { label: "Lookup error", icon: "error", tone: "error" }
            : { label: "Off", icon: "lock", tone: "neutral" };

  return (
    <section className="wt-wf-surface wt-pr-rec" aria-label="Automatic stock prices">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Quote session</h2>
          <span className="wt-caption">
            Opt-in session refresh. Only stock symbols and exchanges are sent to {providerName}. Quotes may be delayed and never overwrite saved prices automatically.
          </span>
        </div>
        <StatusPill label={pill.label} icon={pill.icon} tone={pill.tone} live={isBusy} />
      </div>

      {offline && (
        <StateNotice
          tone="offline"
          title="Offline"
          message="Automatic quote refreshes are paused while offline. Last saved prices remain visible."
        />
      )}

      {missingListingsCount > 0 && (
        <StateNotice
          tone="warning"
          icon="search"
          message={missingListingsCount + (missingListingsCount === 1 ? " holding needs " : " holdings need ") + "an explicit exchange and symbol before automatic lookup."}
        />
      )}

      {failedCount > 0 && (
        <StateNotice
          tone="warning"
          icon="warning"
          message={failedCount + (failedCount === 1 ? " quote is unavailable. " : " quotes are unavailable. ") + "Previous valid values are retained."}
        />
      )}

      {status === "rate_limited" && (
        <StateNotice
          tone="warning"
          icon="pending"
          title="Provider cooldown active"
          message={statusMessage || "Quote checks paused briefly after a rate limit. Remaining listings will resume automatically."}
        />
      )}

      {status === "error" && (
        <StateNotice
          tone="error"
          title="Automatic pricing unavailable"
          message={statusMessage || "Check your key, network or provider quota. Saved valuations stay intact."}
          actionLabel={onRefresh ? "Retry" : undefined}
          onAction={onRefresh}
          disabled={disabled || offline || isBusy}
        />
      )}

      {!isActive ? (
        <form
          className="wt-wf-grid-single"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            if (disabled || offline || readOnly || isBusy) return;
            onEnable?.();
          }}
        >
          <span className="wt-caption">
            Your session key stays in memory only until sign-out, reload or switch-off. It is never logged or persisted.
          </span>
          {!readOnly && (
            <>
              <div className="wt-pr-key-row">
                <TextField
                  label={providerName + " session key"}
                  type={revealKey ? "text" : "password"}
                  autoComplete="off"
                  maxLength={128}
                  value={sessionKey}
                  disabled={disabled || offline}
                  error={keyError}
                  onChange={event => onChangeSessionKey?.(event.target.value)}
                />
                <IconButton
                  icon={revealKey ? "visibilityOff" : "visibility"}
                  label={revealKey ? "Hide session key" : "Show session key"}
                  disabled={disabled}
                  onClick={() => setRevealKey(prev => !prev)}
                />
              </div>
              <div className="wt-wf-actions">
                <Button
                  type="submit"
                  variant="filled"
                  icon="sync"
                  disabled={disabled || offline || isBusy}
                >
                  Enable automatic prices
                </Button>
              </div>
            </>
          )}
        </form>
      ) : (
        <div className="wt-wf-grid-single">
          <div className="wt-wf-surface-header">
            <span className="wt-caption" role="status">
              {statusMessage || (lastUpdatedLabel ? "Last checked " + lastUpdatedLabel : "Showing available session quotes. Saved values are used otherwise.")}
            </span>
            <div className="wt-wf-actions">
              {onRefresh && (
                <Button
                  variant="tonal"
                  icon="refresh"
                  disabled={disabled || offline || isBusy}
                  aria-busy={isBusy || undefined}
                  onClick={onRefresh}
                >
                  {isBusy ? "Refreshing…" : "Refresh now"}
                </Button>
              )}
              {onDisable && !readOnly && (
                <Button variant="text" disabled={disabled} onClick={onDisable}>
                  Turn off automatic prices
                </Button>
              )}
            </div>
          </div>

          {listings.length > 0 && (
            <details>
              <summary className="wt-history-toggle">Choose listings ({listings.length})</summary>
              <div className="wt-pr-listings" role="group" aria-label="Tracked quote listings">
              {listings.map(item => (
                <div key={item.code} className="wt-pr-listing-item">
                  <Checkbox
                    checked={!item.paused}
                    disabled={disabled || readOnly}
                    onChange={checked => onToggleListing?.(item.code, checked)}
                  >
                    <strong>Refresh {item.code}</strong>
                    {item.statusLabel && <span className="wt-caption">{item.statusLabel}</span>}
                  </Checkbox>
                </div>
              ))}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

export default AutoPriceConsentCard;
