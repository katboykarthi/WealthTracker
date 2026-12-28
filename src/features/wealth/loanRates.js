import { decimal, storedDecimal } from "./amounts";
import { anniversary, calendarDay } from "./calendar";
import { parsePaise } from "../../utils/amounts";

// A change applies to the full interest period ending in the selected EMI month.
export function readRateChanges(startDate, changes) {
  if (changes === undefined) return [];
  if (!calendarDay(startDate) || !Array.isArray(changes) || !changes.length || changes.length > 1200) return null;
  let previous = startDate.slice(0, 7);
  const result = [];
  for (const item of changes) {
    if (!item || Object.keys(item).length !== 2 || typeof item.month !== "string" ||
        !calendarDay(item.month + "-01") || item.month <= previous) return null;
    const rate = decimal(item.rate);
    if (!rate) return null;
    result.push({ month: item.month, rate });
    previous = item.month;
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
export function interestCharge(balance, annual, days) {
  const amount = annual.times(balance);
  return (days === undefined ? amount.div(1200) : amount.times(days).div(36500))
    .toDecimalPlaces(0).toNumber();
}

export function validLoanRates(loan) {
  if (loan?.rateChanges === undefined && loan?.firstEmiDate === undefined && loan?.subsequentEmiDates === undefined) return true;
  if (!readEmiDates(loan)) return false;
  if (loan.subsequentEmiDates && loan.endDate && loan.subsequentEmiDates.at(-1) > loan.endDate) return false;
  return Boolean(parsePaise(loan.principal) && parsePaise(loan.emi) && decimal(loan.interest) &&
    readRateChanges(loan.startDate, loan.rateChanges));
}

export function storedRates(startDate, changes) {
  return readRateChanges(startDate, changes)?.map(({ month, rate }) => ({ month, rate: storedDecimal(rate) }));
}

export function rateForMonth(initial, changes, month) {
  let low = 0;
  let high = changes.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (changes[mid].month <= month) low = mid + 1;
    else high = mid;
  }
  return low ? changes[low - 1].rate : initial;
}
