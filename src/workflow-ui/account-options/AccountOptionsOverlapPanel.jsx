import { SelectField, Switch } from "../../design-system/components/Controls";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./account-options.css";

const INCLUSION_META = {
  counted: { label: "Counted in net worth", icon: "checkCircle", tone: "success" },
  excluded: { label: "Ledger only", icon: "info", tone: "neutral" },
  conflict: { label: "Overlap conflict", icon: "warning", tone: "warning" },
};

// Presentation only: net-worth overlap resolution and unique cash-asset mapping belong to Core.
export function AccountOptionsOverlapPanel({
  accounts = [],
  cashAssets = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  onToggleOption,
  onMapCashAsset,
}) {
  const locked = disabled || offline || readOnly;

  return (
    <section className="wt-wf-surface wt-opt-panel" aria-label="Account options and net worth overlap">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Account options &amp; overlap</h2>
          <span className="wt-caption">
            Default account, emergency reserve and allocation exclusion are independent choices. None creates a holding or transfer.
          </span>
        </div>
      </div>

      <StateNotice
        tone="info"
        icon="info"
        message="Account balances remain ledger-only until mapped to a matching cash asset or confirmed as unique in net worth."
      />

      <StateView
        state={state === "ready" && accounts.length === 0 ? "empty" : state}
        loadingLabel="Loading account options…"
        errorTitle="Account options unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="wallet"
        emptyTitle="No active accounts"
        emptyMessage="Add an account first to configure defaults and overlap rules."
      >
        <ul className="wt-wf-group wt-wf-reset-list" aria-label="Account overlap settings">
          {accounts.map(account => {
            const meta = INCLUSION_META[account.inclusion] || INCLUSION_META.excluded;
            return (
              <li key={account.id}>
                <article className="wt-opt-card" data-inclusion={account.inclusion || "excluded"}>
                  <div className="wt-wf-surface-header">
                    <div className="wt-wf-heading-block">
                      <strong>{account.name}</strong>
                      <span className="wt-caption">
                        {account.currency} · Balance: <MoneyValue value={account.balanceLabel} wrap />
                      </span>
                    </div>
                    <StatusPill label={meta.label} icon={meta.icon} tone={meta.tone} />
                  </div>

                  {account.conflictMessage && (
                    <StateNotice tone="warning" icon="warning" message={account.conflictMessage} />
                  )}

                  {onMapCashAsset && (
                    <SelectField
                      label={"Matching cash asset for " + account.name}
                      value={account.mappedAssetId ?? ""}
                      disabled={locked}
                      hint="Prevents counting the same balance twice in net worth."
                      onChange={event => onMapCashAsset(account.id, event.target.value)}
                    >
                      <option value="">Ledger only (do not include in net worth)</option>
                      {cashAssets.map(asset => (
                        <option key={asset.id} value={asset.id}>
                          {asset.name} ({asset.currency})
                        </option>
                      ))}
                    </SelectField>
                  )}

                  <div className="wt-opt-switches">
                    <Switch
                      icon="payments"
                      label={"Default entry account · " + account.name}
                      description="Preselect for new income and expenses in this currency."
                      checked={Boolean(account.isDefault)}
                      disabled={locked}
                      onChange={checked => onToggleOption?.(account.id, "isDefault", checked)}
                    />
                    <Switch
                      icon="shield"
                      label={"Emergency reserve · " + account.name}
                      description="Include balance in emergency runway estimates."
                      checked={Boolean(account.isReserve)}
                      disabled={locked}
                      onChange={checked => onToggleOption?.(account.id, "isReserve", checked)}
                    />
                    <Switch
                      icon="plan"
                      label={"Exclude from allocation · " + account.name}
                      description="Hide from asset allocation weights without changing net worth."
                      checked={Boolean(account.excludeFromAllocation)}
                      disabled={locked}
                      onChange={checked => onToggleOption?.(account.id, "excludeFromAllocation", checked)}
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </StateView>
    </section>
  );
}

export default AccountOptionsOverlapPanel;
