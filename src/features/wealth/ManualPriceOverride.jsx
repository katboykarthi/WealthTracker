import { useId, useRef, useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { QuoteFreshness } from "./QuoteFreshness";
import "./quote-status.css";

// Presentation only: domain validation, decimal precision and persistence stay in Codex-owned modules.
export function ManualPriceOverride({
  holdingName,
  currencyLabel = "INR",
  quoteLabel = "",
  freshness = "unpriced",
  source = "",
  exchange = "",
  symbol = "",
  quotedAt = "",
  note = "",
  active = false,
  overrideValue = "",
  busy = false,
  disabled = false,
  offline = false,
  error = "",
  overrideError = "",
  onRefresh,
  onApplyOverride,
  onClearOverride,
}) {
  const formId = useId();
  const toggleRef = useRef(null);
  const [editing, setEditing] = useState(Boolean(overrideError));
  const [draft, setDraft] = useState(overrideValue);
  const trimmed = String(draft).trim();

  function openEditor() {
    setDraft(overrideValue);
    setEditing(true);
  }

  function closeEditor(restoreFocus = false) {
    setEditing(false);
    if (restoreFocus) toggleRef.current?.focus();
  }

  function submit(event) {
    event.preventDefault();
    if (!trimmed || busy || disabled) return;
    onApplyOverride?.(trimmed);
  }

  function handleKeyDown(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closeEditor(true);
  }

  return (
    <div className="wt-override" data-override-active={active}>
      <QuoteFreshness
        freshness={active ? "manual" : busy ? "loading" : freshness}
        source={source}
        exchange={exchange}
        symbol={symbol}
        quotedAt={quotedAt}
        priceLabel={quoteLabel}
        note={note}
        offline={offline}
        error={error}
      />
      <div className="wt-override-actions">
        {onRefresh && (
          <Button variant="tonal" icon="reset" disabled={busy || disabled || offline}
            aria-busy={busy} onClick={onRefresh}>
            {busy ? "Refreshing…" : "Refresh now"}
          </Button>
        )}
        <Button ref={toggleRef} variant={active ? "tonal" : "text"} icon="edit"
          disabled={busy || disabled} aria-expanded={editing} aria-controls={editing ? formId : undefined}
          onClick={() => (editing ? closeEditor() : openEditor())}>
          {active ? "Edit override" : "Override price"}
        </Button>
        {active && onClearOverride && (
          <Button variant="text" disabled={busy || disabled} onClick={onClearOverride}>
            Use automatic quote
          </Button>
        )}
      </div>
      {editing && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <form id={formId} className="wt-override-form" onSubmit={submit} onKeyDown={handleKeyDown}>
          <TextField
            label={"Manual price (" + currencyLabel + ") for " + holdingName}
            inputMode="decimal"
            autoComplete="off"
            value={draft}
            disabled={busy || disabled}
            error={overrideError}
            hint="Enter the price manually. Your trade history and cost basis stay unchanged."
            onChange={event => setDraft(event.target.value)}
          />
          <div className="wt-override-form-actions">
            <Button variant="text" disabled={busy || disabled} onClick={() => closeEditor(true)}>Cancel</Button>
            <Button type="submit" disabled={!trimmed || busy || disabled}>Apply override</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default ManualPriceOverride;
