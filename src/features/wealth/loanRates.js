import { decimal, storedDecimal } from "./amounts";
import { anniversary, calendarDay } from "./calendar";
import { parsePaise } from "../../utils/amounts";

// One time basis per loan. Mixing due-month and effective-day rules is ambiguous.
export function readRateChanges(startDate, changes) {
  if (changes === undefined) return [];
  if (!calendarDay(startDate) || !Array.isArray(changes) || !changes.length || changes.length > 1200) return null;
  const key = changes[0]?.date !== undefined ? "date" : "month";
  let previous = key === "date" ? startDate : startDate.slice(0, 7);
  const result = [];
  for (const item of changes) {
    const when = item?.[key];
    if (typeof when !== "string" || Object.keys(item).length !== 2 ||
        !calendarDay(key === "date" ? when : when + "-01") || when <= previous) return null;
    const rate = decimal(item.rate);
    if (!rate) return null;
    result.push({ [key]: when, rate });
    previous = when;
  }
  return result;
}

export function readEmiDates({ startDate, firstEmiDate, subsequentEmiDates }) {
  if (firstEmiDate === undefined && subsequentEmiDates === undefined) return [];
  const start = calendarDay(startDate);
  const first = calendarDay(firstEmiDate);
  if (!start || start.getUTCFullYear() < 100 || !first || first <= start) return null;
  const dates = [first];
  if (subsequentEmiDates === undefined) return dates;
  if (!Array.isArray(subsequentEmiDates) || !subsequentEmiDates.length || subsequentEmiDates.length >= 1200) return null;
  for (const date of subsequentEmiDates) {
    const due = calendarDay(date);
    if (!due || due <= dates.at(-1)) return null;
    dates.push(due);
  }
  return dates;
}

// Explicit dates replace consecutive instalments. Resume monthly from the last one.
export function emiPeriod(start, dates, index) {
  if (index < dates.length) {
    const due = dates[index];
    return { due, days: (due - (dates[index - 1] ?? start)) / 86400000 };
  }
  return { due: anniversary(dates.at(-1) ?? start, index + 1 - dates.length) };
}

// Multiply before division so exact half-paise ties round up once per payment.
export function interestCharge(balance, { weight, divisor }) {
  return weight.times(balance).div(divisor).toDecimalPlaces(0).toNumber();
}

export function validLoanRates(loan) {
  if (loan?.rateChanges === undefined && loan?.firstEmiDate === undefined && loan?.subsequentEmiDates === undefined) return true;
  if (!readEmiDates(loan)) return false;
  if (loan.subsequentEmiDates && loan.endDate && loan.subsequentEmiDates.at(-1) > loan.endDate) return false;
  return Boolean(parsePaise(loan.principal) && parsePaise(loan.emi) && decimal(loan.interest) &&
    readRateChanges(loan.startDate, loan.rateChanges));
}

export function storedRates(startDate, changes) {
  return readRateChanges(startDate, changes)?.map(({ rate, ...when }) => ({ ...when, rate: storedDecimal(rate) }));
}

function firstChangeAfter(changes, key, value) {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (changes[mid][key] <= value) low = mid + 1;
    else high = mid;
  }
  return low;
}

// Accrual includes the opening day and excludes the due day. Keep the
// weighted numerator intact until the final charge to avoid rounding each part.
export function periodTerms(initial, changes, from, due, days) {
  const end = due.toISOString().slice(0, 10);
  const dated = Boolean(changes[0]?.date);
  let index = dated ? firstChangeAfter(changes, "date", from.toISOString().slice(0, 10))
    : firstChangeAfter(changes, "month", end.slice(0, 7));
  let annual = index ? changes[index - 1].rate : initial;
  if (!dated || index === changes.length || changes[index].date >= end) {
    return { annual, weight: days ? annual.times(days) : annual, divisor: days ? 36500 : 1200 };
  }
  const parts = [];
  let cursor = from;
  let weight = initial.times(0);
  function accrue(until) {
    const count = (until - cursor) / 86400000;
    parts.push({ annualRate: annual.toFixed(), days: count });
    weight = weight.plus(annual.times(count));
    cursor = until;
  }
  while (index < changes.length && changes[index].date < end) {
    accrue(calendarDay(changes[index].date));
    annual = changes[index++].rate;
  }
  accrue(due);
  return { parts, weight, divisor: days ? 36500 : 1200 * ((due - from) / 86400000) };
}
