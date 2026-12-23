import { Amount, decimal, minor } from "./amounts";
import { parsePaise } from "../../utils/amounts";

export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

export function calendarDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(day + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? date : null;
}

// Anchor every anniversary to the original day, including after short months.
function anniversary(start, months) {
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + months;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(last, start.getUTCDate())));
}

export function depositEstimate({ principal, rate, tenureMonths, startDate }, day) {
  const start = calendarDay(startDate);
  const now = calendarDay(day);
  const months = decimal(tenureMonths);
  const annual = decimal(rate);
  const basis = parsePaise(principal);
  if (!start || start.getUTCFullYear() < 100 || !now || !basis || !decimal(principal) || !annual ||
      !months?.isInteger() || !months.gt(0) || months.gt(120000)) return null;
  const term = months.toNumber();
  const end = anniversary(start, term);
  if (end.getUTCFullYear() > 9999) return null;

  // Nominal annual rate, quarterly reinvestment, fractional periods measured
  // in calendar months. This is an estimate, not a lender settlement amount.
  const factor = annual.div(400).plus(1);
  const amountAt = elapsed => minor(factor.pow(new Amount(elapsed).div(3)).times(basis).div(100));
  const maturity = amountAt(term);
  if (maturity == null) return null;
  const info = { maturityDate: end.toISOString().slice(0, 10), maturityAmount: maturity / 100 };
  if (now < start) return { ...info, state: "scheduled", value: 0 };
  if (now >= end) return { ...info, state: "matured", value: info.maturityAmount };
  let whole = (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + now.getUTCMonth() - start.getUTCMonth();
  if (anniversary(start, whole) > now) whole--;
  const left = anniversary(start, whole);
  const right = anniversary(start, whole + 1);
  const elapsed = new Amount(now - left).div(right - left).plus(whole);
  return { ...info, state: "active", value: amountAt(elapsed) / 100 };
}

export function projectedDeposit(record, day) {
  if (record.typeId !== "fd" || record.valuationMode === "recorded") return null;
  if (record.valuationMode !== "quarterly" && (record.holdingImport || record.source === "angelone")) return null;
  return depositEstimate(record, day);
}
