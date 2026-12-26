import { useId } from "react";
import { Button, SelectField, Switch } from "../../design-system/components/Controls";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./specialist-assets.css";

const CHANNEL_META = {
  available: { label: "Available", icon: "checkCircle", tone: "success" },
  local_only: { label: "Local only", icon: "info", tone: "info" },
  unavailable: { label: "Not configured", icon: "lock", tone: "neutral" },
};

// Presentation only: preference persistence and delivery support belong to Core.
// Matches docs/UI_CONTRACTS.md#screen-contracts row 35 (Preferences; no billing or upgrade controls).
export function PreferencesAndChannelsPanel({
  themeLabel = "",
  onOpenTheme,
  displayCurrency = "",
  currencies = [],
  onChangeCurrency,
  hideAmounts = false,
  onToggleHideAmounts,
  channels = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
}) {
  const headingId = useId();
  const safeCurrencies = Array.isArray(currencies) ? currencies.filter(Boolean) : [];
  const currencyOptions = Array.from(
    new Set(displayCurrency ? [displayCurrency, ...safeCurrencies] : safeCurrencies)
  );
  const safeChannels = Array.isArray(channels) ? channels.filter(Boolean) : [];
  const locked = disabled || readOnly || state !== "ready";
  const idCounts = safeChannels.reduce((counts, ch) => {
    const key = String(ch.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  return (
    <section className="wt-wf-surface wt-sp-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Display preferences &amp; alerts</h2>
          <span className="wt-caption">
            Personal settings stay scoped to this workspace. No remote delivery is enabled without explicit configuration.
          </span>
        </div>
        {readOnly && <StatusPill label="Read-only" icon="lock" tone="neutral" />}
      </div>

      <StateView
        state={state}
        loadingLabel="Loading preferences…"
        errorTitle="Preferences unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        offlineMessage="Local appearance settings apply right away. Remote profile sync resumes when reconnected."
      >
        <div className="wt-sp-card">
          <div className="wt-wf-surface-header">
            <div className="wt-wf-heading-block">
              <strong>Appearance</strong>
              <span className="wt-caption">
                {themeLabel ? "Current theme: " + themeLabel : "Light, dark, black and dynamic palettes."}
              </span>
            </div>
            {onOpenTheme && (
              <Button variant="tonal" icon="palette" disabled={locked} onClick={onOpenTheme}>
                Change theme
              </Button>
            )}
          </div>

          {onChangeCurrency && currencyOptions.length > 0 && (
            <SelectField
              label="Preferred display currency"
              value={displayCurrency || currencyOptions[0]}
              disabled={locked}
              hint="Original record currencies are always preserved."
              onChange={event => onChangeCurrency(event.target.value)}
            >
              {currencyOptions.map(code => <option key={code} value={code}>{code}</option>)}
            </SelectField>
          )}

          {onToggleHideAmounts && (
            <Switch
              icon="visibilityOff"
              label="Hide monetary amounts"
              description="Hide the current financial page while keeping navigation visible."
              checked={Boolean(hideAmounts)}
              disabled={locked}
              onChange={onToggleHideAmounts}
            />
          )}
        </div>

        {safeChannels.length > 0 && (
          <div className="wt-sp-panel">
            <h3 className="wt-wf-group-title">Notification channels</h3>
            <ul className="wt-wf-group wt-wf-reset-list" aria-label="Notification channel availability">
              {safeChannels.map((channel, idx) => {
                const rawKey = String(channel.id ?? "");
                const rowKey = idCounts.get(rawKey) > 1 || !rawKey
                  ? `dup-${idx}-${rawKey || "ch"}`
                  : rawKey;
                const meta = CHANNEL_META[channel.availability] || CHANNEL_META.unavailable;
                return (
                  <li key={rowKey}>
                    <div className="wt-sp-channel">
                      <div className="wt-sp-channel-main">
                        <strong>{channel.label || "Channel"}</strong>
                        {channel.description && <span className="wt-caption">{channel.description}</span>}
                      </div>
                      <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </StateView>
    </section>
  );
}

export default PreferencesAndChannelsPanel;
