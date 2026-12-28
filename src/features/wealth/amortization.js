import { parsePaise } from "../../utils/amounts";
import { decimal } from "./amounts";
import { calendarDay, localDay } from "./calendar";
import { emiPeriod, interestCharge, readEmiDates, periodTerms, readRateChanges } from "./loanRates";

// Limit work for a malformed or exceptionally small EMI. Never return a
// partial schedule as a payoff estimate.
const maxMonths = 1200;

export function paymentSchedule(loan, day = localDay()) {
  const { principal, emi, startDate, interest, rateChanges } = loan;
  const original = parsePaise(principal);
  const instalment = parsePaise(emi);
  const rate = decimal(interest === "" ? 0 : interest ?? 0);
  const start = calendarDay(startDate);
  const dates = readEmiDates(loan);
  if (!dates) return { error: "Enter EMI dates in increasing order after the loan start date." };
  const changes = readRateChanges(startDate, rateChanges);
  if (!changes) return { error: "Enter nonnegative rates in increasing order after the loan start, using only dates or only EMI months." };
  if (!original || !instalment || !rate || !start || start.getUTCFullYear() < 100 || !calendarDay(day)) {
    return { error: "Check the principal, monthly EMI, annual rate and start date." };
  }
  const rows = [];
  let balance = original;
  let outstanding = original;
  let totalInterest = 0;
  let from = start;
  for (let month = 1; month <= maxMonths; month++) {
    const { due, days } = emiPeriod(start, dates, month - 1);
    if (due.getUTCFullYear() > 9999) return { error: "The payoff date is outside the supported calendar." };
    const date = due.toISOString().slice(0, 10);
    const terms = periodTerms(rate, changes, from, due, days);
    const charge = interestCharge(balance, terms);
    from = due;
    if (charge >= instalment) return { error: "The EMI must exceed the interest for " + date + " to reduce principal." };
    const reduction = Math.min(balance, instalment - charge);
    balance -= reduction;
    totalInterest += charge;
    if (!Number.isSafeInteger(original + totalInterest)) {
      return { error: "Total scheduled payments are outside the supported range." };
    }
    if (date <= day) outstanding = balance;
    rows.push({
      ...(dates.length > 1 && days ? { days } : {}),
      ...(terms.parts ? { rateParts: terms.parts } : changes.length ? { annualRate: terms.annual.toFixed() } : {}),
      date, payment: (reduction + charge) / 100, interest: charge / 100,
      principal: reduction / 100, balance: balance / 100,
    });
    if (balance === 0 && month < dates.length) return { error: "Remove EMI dates after the estimated final payment." };
    if (balance === 0 && changes.at(-1)?.date >= date) return { error: "Remove rate changes on or after the estimated final payment." };
    if (balance === 0) return {
      ...(changes[0]?.date ? { datedRates: true } : {}),
      ...(dates.length ? { openingDays: (dates[0] - start) / 86400000 } : {}),
      ...(dates.length > 1 ? { lastExplicitDate: loan.subsequentEmiDates.at(-1) } : {}),
      rows, outstanding: outstanding / 100, endDate: date,
      totalInterest: totalInterest / 100, totalPayments: (original + totalInterest) / 100,
    };
  }
  return { error: "The estimate would exceed 1,200 monthly payments." };
}
