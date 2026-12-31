import { PriceDelta } from "../../design-system/components/PriceDelta";
import Icon from "../../design-system/Icon";
import "./quote-status.css";

// Only label a quote "Live" when the upstream feed explicitly reports real-time data.
const STATES = {
  live: { label: "Live", icon: "check", tone: "success" },
  delayed: { label: "Delayed", icon: "timeline", tone: "info" },
  previous_close: { label: "Previous close", icon: "calendar", tone: "secondary" },
  stale: { label: "Stale", icon: "history", tone: "warning" },
  manual: { label: "Manual override", icon: "edit", tone: "tertiary" },
  unpriced: { label: "Unpriced", icon: "close", tone: "error" },
  ambiguous: { label: "Confirm listing", icon: "search", tone: "warning" },
  loading: { label: "Refreshing…", icon: "reset", tone: "primary" },
};

export function QuoteFreshness({
  freshness = "unpriced",
  source = "",
  exchange = "",
  symbol = "",
  quotedAt = "",
  priceLabel = "",
  priceValue,
  note = "",
  offline = false,
  error = "",
}) {
  const trimmedPrice = String(priceLabel ?? "").trim();
  const hasPrice = trimmedPrice !== "";
  const baseKey = Object.hasOwn(STATES, freshness) ? freshness : "unpriced";
  const resolvedKey = baseKey === "live" && (offline || error || !hasPrice)
    ? (hasPrice ? "stale" : "unpriced")
    : baseKey;
  const state = STATES[resolvedKey];
  const listing = [exchange, symbol].filter(Boolean).join(":");
  const displayPrice = hasPrice ? trimmedPrice : "—";

  return (
    <div className="wt-quote-status" data-freshness={resolvedKey}>
      <div className="wt-quote-head">
        <span className="wt-quote-badge" data-tone={state.tone}
          role={resolvedKey === "loading" ? "status" : undefined}>
          <Icon name={state.icon} size={16} />
          <span>{state.label}</span>
        </span>
        <strong className="wt-quote-price money">
          <PriceDelta value={priceValue}>{displayPrice}</PriceDelta>
        </strong>
      </div>
      {(listing || source || quotedAt) && (
        <dl className="wt-quote-meta">
          {listing && <div><dt>Listing</dt><dd>{listing}</dd></div>}
          {source && <div><dt>Source</dt><dd>{source}</dd></div>}
          {quotedAt && <div><dt>Quoted</dt><dd>{quotedAt}</dd></div>}
        </dl>
      )}
      {note && <p className="wt-quote-notice">{note}</p>}
      {offline && (
        <p className="wt-quote-notice" role="status">
          {hasPrice
            ? "Offline — keeping the last valid quote and timestamp."
            : "Offline — no saved quote is available yet."}
        </p>
      )}
      {error && (
        <p className="wt-quote-notice" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default QuoteFreshness;
