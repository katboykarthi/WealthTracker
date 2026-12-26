import { useId, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import "./planning-tools.css";

// Presentation only: supported asset types and editor routing are supplied by Core.
export function AssetTypeChooserPanel({
  groups = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  disabled = false,
  onSelectType,
  onCancel,
}) {
  const headingId = useId();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const safeGroups = Array.isArray(groups) ? groups.filter(Boolean) : [];
  const filteredGroups = safeGroups
    .map(group => {
      const items = Array.isArray(group.items) ? group.items.filter(Boolean) : [];
      const matched = needle
        ? items.filter(item =>
          [item.label, item.description, group.label]
            .filter(Boolean)
            .some(text => String(text).toLowerCase().includes(needle))
        )
        : items;
      return { ...group, items: matched };
    })
    .filter(group => group.items.length > 0);
  const groupIdCounts = filteredGroups.reduce((counts, group) => {
    const key = String(group.id ?? "");
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

  return (
    <section className="wt-wf-surface wt-pt-panel" aria-labelledby={headingId}>
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2 id={headingId}>Choose asset type</h2>
          <span className="wt-caption">
            Select a supported asset type. Unsupported variants stay disabled until a dedicated editor exists.
          </span>
        </div>
      </div>

      <TextField
        label="Search asset types"
        type="search"
        placeholder="e.g. Stock, Deposit, Gold, Property"
        value={query}
        disabled={disabled || state !== "ready"}
        onChange={event => setQuery(event.target.value)}
      />

      <StateView
        state={state}
        loadingLabel="Loading asset types…"
        errorTitle="Asset types unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
      >
        {filteredGroups.length === 0 ? (
          <StateNotice
            tone="neutral"
            icon="search"
            title="No matching asset types"
            message={needle ? `No asset types match "${query.trim()}".` : "No asset types are available."}
            actionLabel={needle ? "Clear search" : undefined}
            onAction={needle ? () => setQuery("") : undefined}
            disabled={disabled}
          />
        ) : (
          filteredGroups.map((group, gIdx) => {
            const rawGroupId = String(group.id ?? "");
            const groupKey = groupIdCounts.get(rawGroupId) > 1 || !rawGroupId
              ? `${rawGroupId || "group"}-${gIdx}`
              : rawGroupId;
            const itemIdCounts = group.items.reduce((counts, item) => {
              const key = String(item.id ?? "");
              counts.set(key, (counts.get(key) || 0) + 1);
              return counts;
            }, new Map());

            return (
              <div key={groupKey} className="wt-pt-panel">
                {group.label && <h3 className="wt-wf-group-title">{group.label}</h3>}
                <div className="wt-pt-type-grid">
                  {group.items.map((item, iIdx) => {
                    const hasId = item.id !== undefined && item.id !== null && item.id !== "";
                    const rawItemId = String(item.id ?? "");
                    const itemKey = itemIdCounts.get(rawItemId) > 1 || !rawItemId
                      ? `${rawItemId || "item"}-${iIdx}`
                      : rawItemId;
                    const supported = item.supported !== false && hasId;
                    return (
                      <button
                        key={itemKey}
                        type="button"
                        className="wt-pt-type-card"
                        disabled={disabled || !supported || !onSelectType}
                        onClick={() => {
                          if (supported && !disabled) onSelectType?.(item.id);
                        }}
                      >
                        <span className="wt-pt-type-head">
                          <span className="wt-pt-type-icon" aria-hidden="true">
                            <Icon name={item.icon || "wallet"} />
                          </span>
                          <strong>{item.label || "Unnamed type"}</strong>
                        </span>
                        {item.description && <span className="wt-caption">{item.description}</span>}
                        {!supported ? (
                          <StatusPill label="Not supported yet" icon="lock" tone="neutral" />
                        ) : item.trackingNote ? (
                          <StatusPill label={item.trackingNote} icon="info" tone="info" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </StateView>

      {onCancel && (
        <div className="wt-wf-actions">
          <Button variant="text" onClick={onCancel}>Cancel</Button>
        </div>
      )}
    </section>
  );
}

export default AssetTypeChooserPanel;
