import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "../../design-system/Icon";
import { Button } from "../../design-system/components/Controls";
import { LoadingSkeleton } from "../shared/StateView";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import { MoneyValue } from "../shared/MoneyValue";
import { formatAccountMeta, getAccountTypeMeta } from "../shared/accountTypes";
import "./account-selector.css";

// Presentation only: filtering matches display strings already supplied by Core.
export function AccountSelector({
  id,
  label = "Account",
  accounts = [],
  value = "",
  onChange,
  allowUnlinked = false,
  unlinkedLabel = "Keep unlinked",
  unlinkedDetail = "Track in reports only without changing an account balance.",
  searchPlaceholder = "Search by name, type, bank or last 4 digits",
  loading = false,
  error = "",
  onRetry,
  offline = false,
  disabled = false,
  readOnly = false,
  required = false,
  fieldError = "",
  hint = "",
  showSelectedSummary = false,
  emptyTitle = "No accounts yet",
  emptyMessage = "Add an account to track balances and link transactions.",
  onCreateAccount,
  createAccountLabel = "Add account",
}) {
  const generatedId = useId();
  const baseId = id || generatedId;
  const labelId = baseId + "-label";
  const hintId = baseId + "-hint";
  const listboxId = baseId + "-listbox";
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const focusTimerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const selected = accounts.find(account => account.id === value) || null;
  const isStaleValue = Boolean(value && !selected);
  const isInteractive = !disabled && !readOnly && !loading;
  const isOpen = open && isInteractive;

  useEffect(() => () => {
    if (focusTimerRef.current != null) clearTimeout(focusTimerRef.current);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [isOpen]);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = accounts.filter(account => {
      if (!q) return true;
      const haystack = [
        account.name,
        account.group,
        account.type,
        account.typeLabel,
        account.currency,
        account.lastFour,
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
    const list = [];
    if (allowUnlinked && (!q || unlinkedLabel.toLowerCase().includes(q) || "unlinked none".includes(q))) {
      list.push({ id: "", unlinked: true, name: unlinkedLabel, detail: unlinkedDetail });
    }
    for (const account of matched) {
      list.push({ ...account, unlinked: false });
    }
    return list;
  }, [accounts, query, allowUnlinked, unlinkedLabel, unlinkedDetail]);

  const safeActive = options.length ? Math.min(activeIndex, options.length - 1) : -1;

  function openList() {
    if (!isInteractive) return;
    const currentIdx = options.findIndex(opt => opt.id === (value ?? ""));
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);
    setOpen(true);
    if (focusTimerRef.current != null) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      searchRef.current?.focus({ preventScroll: true });
    }, 0);
  }

  function closeList(restoreFocus = false) {
    if (focusTimerRef.current != null) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    setOpen(false);
    setQuery("");
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  function selectOption(option) {
    if (!option || option.disabled || option.archived) return;
    onChange?.(option.id);
    closeList(true);
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList(true);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // A search with no matches must never submit the surrounding payment form.
    if (event.key === "Enter") event.preventDefault();
    if (!options.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(prev => (prev + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(prev => (prev <= 0 ? options.length - 1 : prev - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter" && safeActive >= 0) {
      event.preventDefault();
      const chosen = options[safeActive];
      if (!chosen.disabled && !chosen.archived) selectOption(chosen);
    }
  }

  if (loading) {
    return (
      <div className="wt-acct-sel">
        <span className="wt-acct-sel-label" id={labelId}>{label}</span>
        <LoadingSkeleton label={"Loading " + label.toLowerCase()} rows={2} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="wt-acct-sel">
        <span className="wt-acct-sel-label" id={labelId}>{label}</span>
        <StateNotice
          tone="error"
          title="Accounts unavailable"
          message={error}
          actionLabel={onRetry ? "Try again" : undefined}
          onAction={onRetry}
          disabled={disabled}
        />
      </div>
    );
  }

  if (accounts.length === 0 && !allowUnlinked) {
    return (
      <div className="wt-acct-sel">
        <span className="wt-acct-sel-label" id={labelId}>{label}</span>
        <div className="wt-acct-sel-empty" role="status">
          <strong>{emptyTitle}</strong>
          <span>{emptyMessage}</span>
          {onCreateAccount && !readOnly && (
            <Button variant="tonal" icon="add" disabled={disabled || offline} onClick={onCreateAccount}>
              {createAccountLabel}
            </Button>
          )}
        </div>
        {fieldError && <p className="wt-acct-sel-error" role="alert">{fieldError}</p>}
      </div>
    );
  }

  const triggerMeta = selected
    ? getAccountTypeMeta(selected.type, selected.typeLabel)
    : { icon: allowUnlinked ? "unlink" : "wallet", label: "" };

  const describedBy = (fieldError || hint) ? hintId : undefined;

  return (
    <div ref={wrapperRef} className="wt-acct-sel" data-open={isOpen || undefined}>
      <span className="wt-acct-sel-label" id={labelId}>
        {label}{required ? " (required)" : ""}
      </span>

      <div className="wt-acct-sel-control">
        <button
          ref={triggerRef}
          id={baseId}
          type="button"
          className="wt-acct-sel-trigger"
          disabled={!isInteractive}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-describedby={describedBy}
          data-invalid={Boolean(fieldError) || isStaleValue || undefined}
          data-readonly={readOnly || undefined}
          onClick={() => (isOpen ? closeList(false) : openList())}
          onKeyDown={event => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
              event.preventDefault();
              openList();
            }
          }}
        >
          <span className="wt-wf-sr-only">{label}{required ? " (required)" : ""} </span>
          <span className="wt-acct-sel-icon" data-unlinked={!selected || undefined}>
            <Icon name={triggerMeta.icon} size={20} />
          </span>
          <span className="wt-acct-sel-text" id={baseId + "-value"}>
            <span className="wt-acct-sel-name">
              {selected ? selected.name : isStaleValue ? "Account unavailable" : allowUnlinked ? unlinkedLabel : "Select an account"}
            </span>
            <span className="wt-acct-sel-sub">
              {selected ? formatAccountMeta(selected) : isStaleValue ? "Choose an active account again." : allowUnlinked ? unlinkedDetail : "Choose a destination or source account."}
            </span>
          </span>
          {selected?.balanceLabel && (
            <span className="wt-acct-sel-balance" id={baseId + "-balance"}>
              <MoneyValue value={selected.balanceLabel} tone={selected.balanceState} wrap />
            </span>
          )}
          <Icon name="expand" size={20} />
        </button>
      </div>

      {isOpen && (
        <div className="wt-acct-sel-panel">
          <div className="wt-acct-sel-search">
            <span><Icon name="search" size={18} /></span>
            <input
              ref={searchRef}
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-activedescendant={safeActive >= 0 ? listboxId + "-opt-" + safeActive : undefined}
              aria-label={"Search " + label.toLowerCase()}
              placeholder={searchPlaceholder}
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          <ul id={listboxId} role="listbox" aria-label={label + " options"} className="wt-acct-sel-list">
            {options.length === 0 ? (
              <li className="wt-acct-sel-empty" role="status">
                <span>No matching accounts for “{query.trim()}”.</span>
                {onCreateAccount && !readOnly && (
                  <Button variant="text" icon="add" disabled={disabled || offline} onClick={() => { closeList(false); onCreateAccount(); }}>
                    {createAccountLabel}
                  </Button>
                )}
              </li>
            ) : options.map((option, index) => {
              const isSelected = option.id === (value ?? "");
              const isUnavailable = Boolean(option.disabled || option.archived);
              const meta = option.unlinked ? { icon: "unlink" } : getAccountTypeMeta(option.type, option.typeLabel);
              return (
                // Options are operated via the combobox keyboard handler or pointer click.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                <li
                  key={option.unlinked ? "__unlinked__" : option.id}
                  id={listboxId + "-opt-" + index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isUnavailable || undefined}
                  className="wt-acct-sel-option"
                  data-active={index === safeActive || undefined}
                  onMouseDown={event => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectOption(option)}
                >
                  <span className="wt-acct-sel-icon" data-unlinked={option.unlinked || undefined}>
                    <Icon name={meta.icon} size={18} />
                  </span>
                  <span className="wt-acct-sel-option-body">
                    <span className="wt-acct-sel-name">{option.name}</span>
                    <span className="wt-acct-sel-sub">
                      {option.unlinked ? option.detail : formatAccountMeta(option)}
                      {option.disabledReason ? " · " + option.disabledReason : ""}
                    </span>
                  </span>
                  <span className="wt-acct-sel-option-end">
                    {!option.unlinked && option.archived && <StatusPill label="Archived" icon="archive" tone="neutral" />}
                    {!option.unlinked && option.balanceLabel && (
                      <MoneyValue value={option.balanceLabel} tone={option.balanceState} wrap />
                    )}
                    {isSelected && <Icon name="check" size={18} />}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="wt-wf-actions">
            {onCreateAccount && !readOnly && (
              <Button variant="text" icon="add" disabled={disabled || offline} onClick={() => { closeList(false); onCreateAccount(); }}>
                {createAccountLabel}
              </Button>
            )}
            <Button variant="text" onClick={() => closeList(true)}>Close</Button>
          </div>
        </div>
      )}

      {showSelectedSummary && selected && !isOpen && (
        <div className="wt-acct-sel-summary" role="region" aria-label="Selected account summary">
          <div className="wt-acct-sel-summary-main">
            <span className="wt-acct-sel-icon">
              <Icon name={triggerMeta.icon} size={20} />
            </span>
            <span className="wt-acct-sel-text">
              <span className="wt-acct-sel-name">{selected.name}</span>
              <span className="wt-acct-sel-sub">{formatAccountMeta(selected)}</span>
            </span>
          </div>
          <div className="wt-acct-sel-summary-bal">
            <span className="wt-caption">Current balance</span>
            <strong><MoneyValue value={selected.balanceLabel} tone={selected.balanceState} wrap /></strong>
          </div>
        </div>
      )}

      {accounts.length === 0 && allowUnlinked && onCreateAccount && !readOnly && (
        <div className="wt-acct-sel-empty" role="status">
          <span>{emptyMessage}</span>
          <Button variant="tonal" icon="add" disabled={disabled || offline} onClick={onCreateAccount}>
            {createAccountLabel}
          </Button>
        </div>
      )}

      {fieldError
        ? <p id={hintId} className="wt-acct-sel-error" role="alert">{fieldError}</p>
        : hint && <span id={hintId} className="wt-caption">{hint}</span>}
    </div>
  );
}

export default AccountSelector;
