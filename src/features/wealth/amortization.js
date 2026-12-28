import { parsePaise } from "../../utils/amounts";
import { decimal } from "./amounts";
import { anniversary, calendarDay, localDay } from "./calendar";
import { interestCharge, openingPeriod, rateForMonth, readRateChanges } from "./loanRates";

// Limit work for a malformed or exceptionally small EMI. Never return a
// partial schedule as a payoff estimate.
const maxMonths = 1200;

export function paymentSchedule({ principal, emi, startDate, firstEmiDate, interest, rateChanges }, day = localDay()) {
  const original = parsePaise(principal);
  const instalment = parsePaise(emi);
  const rate = decimal(interest === "" ? 0 : interest ?? 0);
  const start = calendarDay(startDate);
  const opening = openingPeriod(startDate, firstEmiDate);
  if (opening?.error) return opening;
  const changes = readRateChanges(startDate, rateChanges);
  if (!changes) return { error: "Enter nonnegative rates in increasing EMI months after the loan start month." };
  if (!original || !instalment || !rate || !start || start.getUTCFullYear() < 100 || !calendarDay(day)) {
    return { error: "Check the principal, monthly EMI, annual rate and start date." };
  }
  const rows = [];
  let balance = original;
  let outstanding = original;
  let totalInterest = 0;
  for (let month = 1; month <= maxMonths; month++) {
    const due = opening ? anniversary(opening.first, month - 1) : anniversary(start, month);
    if (due.getUTCFullYear() > 9999) return { error: "The payoff date is outside the supported calendar." };
    const date = due.toISOString().slice(0, 10);
    const annual = rateForMonth(rate, changes, date.slice(0, 7));
    const charge = interestCharge(balance, annual, month === 1 ? opening?.days : undefined);
    if (charge >= instalment) return { error: "The EMI must exceed the interest for " + date + " to reduce principal." };
    const reduction = Math.min(balance, instalment - charge);
    balance -= reduction;
    totalInterest += charge;
    if (!Number.isSafeInteger(original + totalInterest)) {
      return { error: "Total scheduled payments are outside the supported range." };
    }
    if (date <= day) outstanding = balance;
    rows.push({
      ...(changes.length ? { annualRate: annual.toFixed() } : {}),
      date, payment: (reduction + charge) / 100, interest: charge / 100,
      principal: reduction / 100, balance: balance / 100,
    });
    if (balance === 0) return {
      ...(opening ? { openingDays: opening.days } : {}),
      rows, outstanding: outstanding / 100, endDate: date,
      totalInterest: totalInterest / 100, totalPayments: (original + totalInterest) / 100,
    };
  }
  return { error: "The estimate would exceed 1,200 monthly payments." };
}
