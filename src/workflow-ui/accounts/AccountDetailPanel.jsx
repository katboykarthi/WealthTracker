import { useMemo, useState } from "react";
import { FilterChip } from "../../design-system/components/Chips";
import { Button, TextField } from "../../design-system/components/Controls";
import { StateNotice } from "../shared/StateNotice";
import { StateView } from "../shared/StateView";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue } from "../shared/MoneyValue";
import { formatAccountMeta, getAccountTypeMeta } from "../shared/accountTypes";
import Icon from "../../design-system/Icon";
import "./account-management.css";

const KIND_FILTERS = [
  { id: "all", label: "All" },
  { id: "link", label: "Linked" },
  { id: "transfer", label: "Transfers" },
  { id: "adjust", label: "Adjustments" },
  { id: "reversed", label: "Reversed" },
];

// Presentation only: history ordering, deltas and running balances come preformatted from Core.
export function AccountDetailPanel({
  account = null,
  history = [],
  state = "ready",
  errorMessage = "",
  onRetry,
  offline = false,
  readOnly = false,
  disabled = false,
  onEdit,
  onAdjustBalance,
  onReconcile,
  onTransfer,
  onImportStatement,
  onArchiveToggle,
  onReverseEntry,
  onLinkRecord,
}) {
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("all");

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter(item => {
      if (kindFilter === "reversed" && !item.reversed) return false;
      if (kindFilter !== "all" && kindFilter !== "reversed" && item.kind !== kindFilter) return false;
      if (!q) return true;
      return [
        item.title,
        item.date,
        item.counterparty,
        item.reference,
        item.note,
        item.deltaLabel,
        item.fxDetail,
      ].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [history, search, kindFilter]);

  if (!account && state === "ready") {
    return (
      <section className="wt-wf-surface wt-acct-mgr" aria-label="Account details">
        <StateView
          state="empty"
          offline={offline}
          emptyIcon="wallet"
          emptyTitle="Select an account"
          emptyMessage="Choose an account from the list to inspect its opening balance, history and actions."
        />
      </section>
    );
  }

  const meta = account ? getAccountTypeMeta(account.type, account.typeLabel) : null;
  const isLocked = disabled || offline || readOnly;

  return (
    <section className="wt-wf-surface wt-acct-mgr" aria-label="Account details and history">
      <StateView
        state={state}
        loadingLabel="Loading account history…"
        errorTitle="Account history unavailable"
        errorMessage={errorMessage}
        onRetry={onRetry}
        offline={offline}
      >
        {account && (
          <>
            <div className="wt-acct-detail-hero">
              <div className="wt-acct-card-main">
                <span className="wt-acct-card-icon">
                  <Icon name={meta.icon} size={22} />
                </span>
                <div className="wt-acct-card-info">
                  <div className="wt-acct-card-title-row">
                    <h2>{account.name}</h2>
                    <StatusPill
                      label={account.archived ? "Archived" : "Active"}
                      icon={account.archived ? "archive" : "checkCircle"}
                      tone={account.archived ? "neutral" : "success"}
                    />
                  </div>
                  <span className="wt-caption">{formatAccountMeta(account, { includeArchived: false })}</span>
                </div>
              </div>

              <div className="wt-acct-detail-metrics">
                <div className="wt-acct-detail-metric">
                  <span className="wt-caption">{account.archived ? "Closing balance" : "Current balance"}</span>
                  <strong><MoneyValue value={account.balanceLabel} tone={account.balanceState} wrap /></strong>
                </div>
                <div className="wt-acct-detail-metric">
                  <span className="wt-caption">Opening balance{account.openingDate ? " · " + account.openingDate : ""}</span>
                  <strong><MoneyValue value={account.openingLabel} wrap /></strong>
                </div>
                {account.reconciledLabel && (
                  <div className="wt-acct-detail-metric">
                    <span className="wt-caption">Last reconciled</span>
                    <strong>{account.reconciledLabel}</strong>
                  </div>
                )}
              </div>

              {account.archived && (
                <StateNotice
                  tone="info"
                  icon="archive"
                  message="This account is archived. History stays available for review. Reopen it to add or reverse entries."
                />
              )}

              <div className="wt-acct-card-actions" role="group" aria-label="Account actions">
                {!account.archived && onImportStatement && account.canImportStatement && (
                  <Button variant="tonal" icon="upload" disabled={isLocked} onClick={onImportStatement}>
                    Import statement
                  </Button>
                )}
                {!account.archived && onLinkRecord && (
                  <Button variant="tonal" icon="link" disabled={isLocked || account.disableLink} onClick={onLinkRecord}>
                    Link record
                  </Button>
                )}
                {!account.archived && onTransfer && (
                  <Button variant="tonal" icon="money" disabled={isLocked || account.disableTransfer} onClick={onTransfer}>
                    Transfer
                  </Button>
                )}
                {!account.archived && onAdjustBalance && (
                  <Button variant="tonal" icon="edit" disabled={isLocked} onClick={onAdjustBalance}>
                    Adjust balance
                  </Button>
                )}
                {!account.archived && onReconcile && (
                  <Button variant="tonal" icon="verified" disabled={isLocked} onClick={onReconcile}>
                    Reconcile
                  </Button>
                )}
                {onEdit && !readOnly && (
                  <Button variant="text" icon="edit" disabled={isLocked} onClick={onEdit}>Edit</Button>
                )}
                {onArchiveToggle && !readOnly && (
                  <Button
                    variant="text"
                    icon={account.archived ? "unarchive" : "archive"}
                    disabled={isLocked}
                    onClick={() => onArchiveToggle(!account.archived)}
                  >
                    {account.archived ? "Reopen" : "Archive"}
                  </Button>
                )}
              </div>
            </div>

            <div className="wt-acct-list-group">
              <div className="wt-wf-surface-header">
                <h3>Transaction history</h3>
                <span className="wt-caption" role="status">
                  {filteredHistory.length} {filteredHistory.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              <TextField
                label="Search history"
                type="search"
                value={search}
                placeholder="Date, description, reference or note"
                onChange={event => setSearch(event.target.value)}
              />

              <div className="wt-chips" role="group" aria-label="Filter history entries">
                {KIND_FILTERS.map(item => (
                  <FilterChip
                    key={item.id}
                    label={item.label}
                    selected={kindFilter === item.id}
                    onChange={() => setKindFilter(item.id)}
                  />
                ))}
              </div>

              {history.length === 0 ? (
                <StateNotice
                  tone="neutral"
                  icon="history"
                  title="No posted entries yet"
                  message="Link an existing income or expense, transfer funds, or import a bank statement."
                />
              ) : filteredHistory.length === 0 ? (
                <StateNotice
                  tone="neutral"
                  icon="search"
                  title="No matching entries"
                  message="Try another search term or clear the filter."
                  actionLabel="Clear filters"
                  onAction={() => { setSearch(""); setKindFilter("all"); }}
                />
              ) : (
                <ul className="wt-wf-group wt-wf-reset-list" aria-label="Account ledger entries">
                  {filteredHistory.map(item => (
                    <li key={item.id}>
                      <article
                        className="wt-acct-history-item"
                        data-reversed={item.reversed || undefined}
                      >
                        <div className="wt-acct-history-top">
                          <div className="wt-acct-history-info">
                            <div className="wt-acct-history-title">
                              <span>{item.title}</span>
                              {item.typeLabel && <StatusPill label={item.typeLabel} tone={item.typeTone || "neutral"} />}
                              {item.reversed && <StatusPill label="Reversed" icon="undo" tone="neutral" />}
                              {item.mismatchWarning && <StatusPill label="Check link" icon="warning" tone="error" />}
                            </div>
                            <span className="wt-caption">
                              {[item.date, item.counterparty, item.reference && "Ref " + item.reference].filter(Boolean).join(" · ")}
                            </span>
                            {item.note && <span className="wt-caption">{item.note}</span>}
                            {item.fxDetail && <span className="wt-caption">{item.fxDetail}</span>}
                          </div>
                          <div className="wt-acct-history-amounts">
                            <strong><MoneyValue value={item.deltaLabel} tone={item.deltaTone} wrap /></strong>
                            <span className="wt-caption">
                              Balance: <MoneyValue value={item.balanceAfterLabel} wrap />
                            </span>
                          </div>
                        </div>

                        {item.mismatchWarning && (
                          <StateNotice tone="error" message={item.mismatchWarning} />
                        )}

                        {(item.canReverse || item.reversedNote) && (
                          <div className="wt-acct-history-foot">
                            <span>{item.reversedNote || (item.reversed ? "Original entry kept for audit history." : "Posting verified in ledger.")}</span>
                            {item.canReverse && !item.reversed && !account.archived && onReverseEntry && !readOnly && (
                              <Button
                                variant="text"
                                icon="undo"
                                disabled={isLocked}
                                onClick={() => onReverseEntry(item.id)}
                              >
                                Reverse entry
                              </Button>
                            )}
                          </div>
                        )}
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </StateView>
    </section>
  );
}

export default AccountDetailPanel;
