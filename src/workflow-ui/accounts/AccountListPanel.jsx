import { useMemo, useState } from "react";
import Icon from "../../design-system/Icon";
import { FilterChip } from "../../design-system/components/Chips";
import { Button, TextField } from "../../design-system/components/Controls";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue } from "../shared/MoneyValue";
import { formatAccountMeta, getAccountTypeMeta } from "../shared/accountTypes";
import "./account-management.css";

const PAGE_SIZE = 25;

// Presentation only: totals by currency, balances and permissions are supplied by Core.
export function AccountListPanel({
  accounts = [],
  currencyTotals = [],
  selectedId = "",
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  readOnly = false,
  disabled = false,
  onSelectAccount,
  onCreateAccount,
  onCreateBankAccount,
  onEditAccount,
  onAdjustBalance,
  onReconcile,
  onTransfer,
  onImportStatement,
  onArchiveToggle,
  note = "These balances are tracked separately from net worth until cash overlap is resolved.",
}) {
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(true);
  const [activeLimit, setActiveLimit] = useState(PAGE_SIZE);
  const [archivedLimit, setArchivedLimit] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter(account => {
      if (!showArchived && account.archived) return false;
      if (!q) return true;
      return [
        account.name,
        account.group,
        account.type,
        account.typeLabel,
        account.currency,
        account.lastFour,
      ].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [accounts, query, showArchived]);

  const { active, archived } = useMemo(() => ({
    active: filtered.filter(account => !account.archived),
    archived: filtered.filter(account => account.archived),
  }), [filtered]);
  const visibleActive = active.slice(0, activeLimit);
  const visibleArchived = archived.slice(0, archivedLimit);
  const activeRemaining = active.length - visibleActive.length;
  const archivedRemaining = archived.length - visibleArchived.length;
  const hasArchived = useMemo(() => accounts.some(account => account.archived), [accounts]);
  const resolvedState = state === "ready" && accounts.length === 0 ? "empty" : state;

  function resetLimits() {
    setActiveLimit(PAGE_SIZE);
    setArchivedLimit(PAGE_SIZE);
  }

  function renderAccount(account) {
    const meta = getAccountTypeMeta(account.type, account.typeLabel);
    const isSelected = account.id === selectedId;
    const isLocked = disabled || offline || readOnly;
    return (
      <article
        key={account.id}
        className="wt-acct-card"
        data-selected={isSelected || undefined}
        data-archived={account.archived || undefined}
      >
        <div className="wt-acct-card-main">
          <span className="wt-acct-card-icon">
            <Icon name={meta.icon} size={22} />
          </span>
          <div className="wt-acct-card-info">
            <div className="wt-acct-card-title-row">
              <span className="wt-acct-card-name">{account.name}</span>
              <StatusPill
                label={account.archived ? "Archived" : "Active"}
                icon={account.archived ? "archive" : "checkCircle"}
                tone={account.archived ? "neutral" : "success"}
              />
              {account.hasConflict && (
                <StatusPill label="Needs review" icon="warning" tone="warning" />
              )}
            </div>
            <span className="wt-caption">{formatAccountMeta(account, { includeArchived: false })}</span>
            {account.openingLabel && (
              <span className="wt-caption">
                Opening: <MoneyValue value={account.openingLabel} />
                {account.openingDate ? " · " + account.openingDate : ""}
              </span>
            )}
          </div>
          <div className="wt-acct-card-balance">
            <span className="wt-caption">{account.archived ? "Closing balance" : "Current balance"}</span>
            <strong><MoneyValue value={account.balanceLabel} tone={account.balanceState} wrap /></strong>
          </div>
        </div>

        <div className="wt-acct-card-actions" role="group" aria-label={"Actions for " + account.name}>
          {onSelectAccount && (
            <Button
              variant={isSelected ? "filled" : "tonal"}
              icon="history"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelectAccount(account.id)}
            >
              Details
            </Button>
          )}
          {!account.archived && onTransfer && (
            <Button variant="text" icon="money" disabled={isLocked || account.disableTransfer} onClick={() => onTransfer(account.id)}>
              Transfer
            </Button>
          )}
          {!account.archived && onAdjustBalance && (
            <Button variant="text" icon="edit" disabled={isLocked} onClick={() => onAdjustBalance(account.id)}>
              Adjust balance
            </Button>
          )}
          {!account.archived && onReconcile && (
            <Button variant="text" icon="verified" disabled={isLocked} onClick={() => onReconcile(account.id)}>
              Reconcile
            </Button>
          )}
          {!account.archived && onImportStatement && account.canImportStatement && (
            <Button variant="text" icon="upload" disabled={isLocked} onClick={() => onImportStatement(account.id)}>
              Import statement
            </Button>
          )}
          {onEditAccount && !readOnly && (
            <Button variant="text" icon="edit" disabled={isLocked} onClick={() => onEditAccount(account.id)}>
              Edit
            </Button>
          )}
          {onArchiveToggle && !readOnly && (
            <Button
              variant="text"
              icon={account.archived ? "unarchive" : "archive"}
              disabled={isLocked}
              onClick={() => onArchiveToggle(account.id, !account.archived)}
            >
              {account.archived ? "Reopen" : "Archive"}
            </Button>
          )}
        </div>
      </article>
    );
  }

  return (
    <section className="wt-wf-surface wt-acct-mgr" aria-label="Accounts">
      <div className="wt-wf-surface-header">
        <div className="wt-wf-heading-block">
          <h2>Accounts</h2>
          {note && <span className="wt-caption">{note}</span>}
        </div>
        {!readOnly && (onCreateAccount || onCreateBankAccount) && (
          <div className="wt-wf-actions">
            {onCreateBankAccount && (
              <Button variant="tonal" icon="wealth" disabled={disabled || offline} onClick={onCreateBankAccount}>
                Add bank account
              </Button>
            )}
            {onCreateAccount && (
              <Button icon="add" disabled={disabled || offline} onClick={onCreateAccount}>
                Add account
              </Button>
            )}
          </div>
        )}
      </div>

      {readOnly && (
        <StateNotice tone="neutral" icon="lock" title="Read-only view" message="Account actions are disabled in this session." />
      )}

      <StateView
        state={resolvedState}
        loadingLabel="Loading accounts…"
        errorTitle="Accounts unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
        emptyIcon="wallet"
        emptyTitle="Start with an opening balance"
        emptyMessage="Add a savings, current, cash, wallet or brokerage account using a statement or cash count."
        emptyActionLabel={!readOnly && onCreateAccount ? "Add account" : undefined}
        onEmptyAction={!readOnly && !disabled && !offline ? onCreateAccount : undefined}
      >
        {currencyTotals.length > 0 && (
          <div className="wt-acct-totals" role="region" aria-label="Active balances by currency">
            {currencyTotals.map(total => (
              <div key={total.currency} className="wt-acct-total-chip">
                <span className="wt-caption">{total.currency} · {total.label || "Active"}</span>
                <strong><MoneyValue value={total.amountLabel} tone={total.tone} wrap /></strong>
              </div>
            ))}
          </div>
        )}

        <div className="wt-acct-filter-row">
          <TextField
            label="Filter accounts"
            type="search"
            value={query}
            placeholder="Name, type, bank or last 4 digits"
            onChange={event => {
              setQuery(event.target.value);
              resetLimits();
            }}
          />
          {hasArchived && (
            <div className="wt-chips">
              <FilterChip
                label="Show archived"
                icon="archive"
                selected={showArchived}
                onChange={next => {
                  setShowArchived(next);
                  resetLimits();
                }}
              />
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <StateNotice
            tone="neutral"
            icon="search"
            title="No matching accounts"
            message="Try clearing your search or showing archived accounts."
            actionLabel="Clear filter"
            onAction={() => {
              setQuery("");
              setShowArchived(true);
              resetLimits();
            }}
          />
        ) : (
          <>
            {active.length > 0 && (
              <div className="wt-acct-list-group" role="region" aria-label="Active accounts">
                <h3 className="wt-acct-group-title">Active accounts ({active.length})</h3>
                {(activeRemaining > 0 || activeLimit > PAGE_SIZE) && (
                  <span className="wt-caption" role="status">
                    Showing {visibleActive.length} of {active.length} active accounts
                  </span>
                )}
                <div className="wt-wf-group">{visibleActive.map(renderAccount)}</div>
                {activeRemaining > 0 && (
                  <div className="wt-wf-actions">
                    <Button variant="tonal" onClick={() => setActiveLimit(count => count + PAGE_SIZE)}>
                      Show more active ({activeRemaining} remaining)
                    </Button>
                  </div>
                )}
              </div>
            )}
            {archived.length > 0 && (
              <div className="wt-acct-list-group" role="region" aria-label="Archived accounts">
                <h3 className="wt-acct-group-title">Archived accounts ({archived.length})</h3>
                {(archivedRemaining > 0 || archivedLimit > PAGE_SIZE) && (
                  <span className="wt-caption" role="status">
                    Showing {visibleArchived.length} of {archived.length} archived accounts
                  </span>
                )}
                <div className="wt-wf-group">{visibleArchived.map(renderAccount)}</div>
                {archivedRemaining > 0 && (
                  <div className="wt-wf-actions">
                    <Button variant="tonal" onClick={() => setArchivedLimit(count => count + PAGE_SIZE)}>
                      Show more archived ({archivedRemaining} remaining)
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </StateView>
    </section>
  );
}

export default AccountListPanel;
