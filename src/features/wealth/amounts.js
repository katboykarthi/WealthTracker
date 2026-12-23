import Decimal from "decimal.js-light";
import { SECURITY_SETTINGS } from "../../constants";

// Keep financial calculations separate from any Decimal configuration in charts.
export const Amount = Decimal.clone({ precision: 64, rounding: Decimal.ROUND_HALF_UP });

export function decimal(raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const value = String(raw).trim();
  if (!/^(?:\d{1,18}(?:\.\d{0,18})?|\.\d{1,18})(?:e[+-]?\d{1,2})?$/i.test(value)) return null;
  const result = new Amount(value);
  return result.decimalPlaces() <= 18 && result.lt("1e18") ? result : null;
}

// Quantities stay compatible with numeric legacy fields when lossless.
export function storedDecimal(amount) {
  const number = amount.toNumber();
  return amount.eq(String(number)) ? number : amount.toFixed();
}

export function minor(amount) {
  if (!amount || amount.gt(SECURITY_SETTINGS.MAX_VALUE)) return null;
  return amount.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function moneyFields(value, cost) {
  const pnl = cost === null ? null : (value - cost) / 100;
  return { value: value / 100, invested: cost === null ? null : cost / 100, pnl,
    pnlPct: cost > 0 ? (value - cost) / cost * 100 : null };
}

export function positionValue(quantity, price, average = "", { totalCost } = {}) {
  const units = decimal(quantity);
  const quote = decimal(price);
  if (!units?.gt(0) || !quote?.gt(0)) return null;
  const value = minor(units.times(quote));
  if (!value) return null;
  const basis = totalCost ?? average;
  const input = basis === "" ? null : decimal(basis);
  if (basis !== "" && !input) return null;
  const cost = input?.gt(0) ? minor(totalCost == null ? units.times(input) : input) : null;
  if (input?.gt(0) && !cost) return null;
  return {
    quantity: storedDecimal(units), price: storedDecimal(quote),
    average: totalCost == null && input?.gt(0) ? storedDecimal(input) : null,
    ...moneyFields(value, cost),
  };
}

export function sameNumber(a, b) {
  return decimal(a)?.eq(decimal(b) ?? -1) ?? false;
}

// Keep the recorded report balance when the user edits only the label, cost
// or notes. A broker's rounded per-unit price may not reproduce its total.
export function editPosition(record, quantity, price, average, options = {}) {
  const next = positionValue(quantity, price, average, options);
  if (!record || !next) return next;
  const physical = record.holdingType === "physical";
  if (physical !== (options.totalCost != null)) return next;
  const previousQty = physical ? record.weightGrams : record.shares ?? record.units;
  if (!sameNumber(quantity, previousQty)) return next;
  const previousPrice = physical ? record.pricePerGram : record.cmp;
  const amount = sameNumber(price, previousPrice) ? minor(decimal(record.value)) : null;
  const previousAverage = record.avgPrice ?? record.avgNav;
  const keepCost = !physical && (sameNumber(average, previousAverage) ||
    (!average && !decimal(previousAverage)?.gt(0)));
  const cost = (keepCost && minor(decimal(record.invested))) || minor(decimal(next.invested));
  return { ...next, ...moneyFields(amount ?? minor(decimal(next.value)), cost) };
}

export function positionFields(position) {
  const { invested, value, pnl, pnlPct } = position;
  return { invested, value, pnl, pnlPct };
}
