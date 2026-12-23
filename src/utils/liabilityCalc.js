import { paymentSchedule } from "../features/wealth/amortization";
import { decimal, minor } from "../features/wealth/amounts";

// The recorded balance remains authoritative until the user updates it.
// The monthly installment projection is not evidence of a payment.
export function recordedBalance(loan) {
  const amount = minor(decimal(loan?.value ?? loan?.principal));
  return amount === null ? null : amount / 100;
}

/** Returns the number of whole months between two date strings / Date objects. */
export function monthsBetween(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s) || isNaN(e)) return 0;
  return Math.max(
    0,
    (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth())
  );
}

// Keep legacy balance-only loans usable without inventing a schedule.
export function calcOutstanding(liability, day) {
  if (!liability?.principal || !Number(liability.emi) || !liability.startDate) return recordedBalance(liability);
  return paymentSchedule(liability, day).outstanding ?? null;
}

/**
 * Returns the auto-calculated end date (YYYY-MM-DD) from principal and EMI.
 * Returns null if inputs are invalid.
 */
export function calcEndDate(principal, emi, startDate, interest = 0) {
  return paymentSchedule({ principal, emi, startDate, interest }).endDate ?? null;
}

/**
 * Returns the number of months remaining until endDate (from today).
 * Returns 0 if the loan is already past its end date.
 */
export function calcMonthsRemaining(endDate) {
  if (!endDate) return null;
  const end = new Date(endDate);
  if (isNaN(end)) return null;
  const today = new Date();
  const months =
    (end.getUTCFullYear() - today.getFullYear()) * 12 +
    (end.getUTCMonth() - today.getMonth());
  return Math.max(0, months);
}

/**
 * Returns a human-readable "closing in" string.
 * e.g. "8 months", "2 yrs 3 mo", "CLOSED"
 */
export function formatClosingIn(endDate) {
  const months = calcMonthsRemaining(endDate);
  if (months === null) return "—";
  if (months === 0) return "CLOSED";
  if (months < 12) return `${months} mo`;
  const yrs = Math.floor(months / 12);
  const mo = months % 12;
  return mo > 0 ? `${yrs} yr ${mo} mo` : `${yrs} yr`;
}

/**
 * Returns the % of the loan paid off (0–100).
 */
export function calcPctPaid(liability) {
  const p = Number(liability?.principal) || Number(liability?.value) || 0;
  if (!p) return 0;
  const outstanding = calcOutstanding(liability);
  if (outstanding === null) return null;
  return Math.min(100, Math.max(0, Math.round(((p - outstanding) / p) * 100)));
}
