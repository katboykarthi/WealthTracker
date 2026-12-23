import { useState } from "react";
import { Button, TextField } from "../../design-system/components/Controls";
import { formatBalance } from "../../utils/formatting";
import { cacheObservation } from "./prices";
import { openGoogleFinance, getCachedPrice, formatUpdatedAt } from "../../services/priceService";

export function InvestmentForm({ children, onCancel, save, editing, error, saveAndAdd }) {
  return (
    <form className="wt-form" onSubmit={event => {
      event.preventDefault();
      if (saveAndAdd && event.nativeEvent.submitter?.name === "another") saveAndAdd();
      else save();
    }}>
      {children}
      {error && <span className="wt-loss" role="alert">{error}</span>}
      <div className="wt-form-actions">
        <Button variant="text" onClick={onCancel}>{editing ? "Cancel" : "Back"}</Button>
        <Button type="submit">{editing ? "Save changes" : "Save asset"}</Button>
        {saveAndAdd && !editing && <Button type="submit" name="another" variant="tonal">Save &amp; add</Button>}
      </div>
    </form>
  );
}

export function NumericField({ label, value, set, ...props }) {
  return <TextField label={label} value={value} onChange={event => set(event.target.value)}
    type="number" min="0" step="any" {...props} />;
}

export function Notes({ value, set }) {
  return <TextField label="Notes (optional)" maxLength={255} value={value} onChange={event => set(event.target.value)} />;
}

export function PnlPreview({ position, currency = "INR" }) {
  if (!position) return null;
  const { value, invested, pnl, pnlPct } = position;
  return (
    <div className="wt-finance-preview money">
      <div>Invested <strong>{formatBalance(invested, currency)}</strong></div>
      <div>Current value <strong>{formatBalance(value, currency)}</strong></div>
      {pnl == null
        ? <span className="wt-caption">Enter a purchase cost to see gain or loss.</span>
        : <div>Gain / loss <strong className={pnl >= 0 ? "wt-gain" : "wt-loss"}>
          {formatBalance(pnl, currency, true)} ({pnlPct.toFixed(2)}%)
        </strong></div>}
    </div>
  );
}

export function PriceLookup({ symbol, exchange, set, cacheExchange = exchange }) {
  const [message, setMessage] = useState("");
  const cached = symbol && getCachedPrice(symbol, cacheExchange);
  function lookup() {
    const result = openGoogleFinance(symbol, exchange, cacheExchange);
    if (result.cached) {
      set(String(result.price), cacheObservation(result.updatedAt));
      setMessage("Applied the cached price from " + formatUpdatedAt(result.updatedAt) + ".");
    } else {
      setMessage("Enter the price from Google Finance manually.");
    }
  }
  return (
    <div>
      <Button variant="tonal" disabled={!symbol} onClick={lookup}>
        {cached ? "Use cached price · " + formatUpdatedAt(cached.updatedAt) : "Open Google Finance"}
      </Button>
      <span role="status" className="wt-caption">{message}</span>
    </div>
  );
}
