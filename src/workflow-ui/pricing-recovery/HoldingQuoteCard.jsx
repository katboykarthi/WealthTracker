import { ManualPriceOverride } from "../../features/wealth/ManualPriceOverride";
import { MoneyValue } from "../shared/MoneyValue";
import { StateNotice } from "../shared/StateNotice";
import { StatusPill } from "../shared/StatusPill";
import "./pricing-recovery.css";

// Composes existing QuoteFreshness/ManualPriceOverride with holding context and read-only/retry states.
export function HoldingQuoteCard({
  holdingName,
  quantityLabel = "",
  valuationLabel = "",
  currencyLabel = "INR",
  quoteLabel = "",
  freshness = "unpriced",
  source = "",
  exchange = "",
  symbol = "",
  quotedAt = "",
  note = "",
  overrideActive = false,
  overrideValue = "",
  overrideError = "",
  busy = false,
  disabled = false,
  readOnly = false,
  offline = false,
  error = "",
  onRefresh,
  onApplyOverride,
  onClearOverride,
}) {
  return (
    <article className="wt-pr-holding-card" aria-label={holdingName ? "Quote details for " + holdingName : "Holding quote details"}>
      <div className="wt-pr-holding-head">
        <div className="wt-wf-heading-block">
          <h3>{holdingName}</h3>
          {quantityLabel && <span className="wt-caption">{quantityLabel}</span>}
        </div>
        {valuationLabel && (
          <div className="wt-wf-heading-block" style={{ textAlign: "end" }}>
            <span className="wt-caption">Valuation</span>
            <strong><MoneyValue value={valuationLabel} wrap /></strong>
          </div>
        )}
      </div>

      {freshness === "ambiguous" && (
        <StateNotice
          tone="warning"
          icon="search"
          message="Multiple or missing exchange listings found. Confirm the listing (e.g. NSE:INFY or BSE:INFY) before automatic lookup."
        />
      )}

      {readOnly && (
        <StatusPill label="Read-only quote" icon="lock" tone="neutral" />
      )}

      <ManualPriceOverride
        holdingName={holdingName}
        currencyLabel={currencyLabel}
        quoteLabel={quoteLabel}
        freshness={freshness}
        source={source}
        exchange={exchange}
        symbol={symbol}
        quotedAt={quotedAt}
        note={note}
        active={overrideActive}
        overrideValue={overrideValue}
        busy={busy}
        disabled={disabled || readOnly}
        offline={offline}
        error={error}
        overrideError={overrideError}
        onRefresh={readOnly ? undefined : onRefresh}
        onApplyOverride={readOnly ? undefined : onApplyOverride}
        onClearOverride={readOnly ? undefined : onClearOverride}
      />
    </article>
  );
}

export default HoldingQuoteCard;
