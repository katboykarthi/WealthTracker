import { parsePaise } from "../../utils/amounts";
import { decimal } from "./amounts";
import { scales } from "../accounts/book";

function check(ok) {
  if (!ok) throw Error("Check the balance, EMI, rate and prepayment amounts.");
}

// Start with the saved lender balance on a payment boundary. Use integer
// hundredths through the last (possibly smaller) instalment.
function projection(balance, emi, rate, months) {
  let interest = 0;
  let periods = 0;
  while (balance && periods < months) {
    const charge = rate.times(balance).div(1200).toDecimalPlaces(0).toNumber();
    if (charge >= emi) return null;
    interest += charge;
    check(Number.isSafeInteger(interest));
    balance -= Math.min(emi - charge, balance);
    periods++;
  }
  return balance ? null : { months: periods, interest, emi: periods ? emi : 0 };
}

export function comparePrepayment(loan, input) {
  const currency = loan.currency || "INR";
  const balance = parsePaise(loan.value ?? loan.principal);
  const emi = parsePaise(loan.emi);
  const rate = decimal(loan.interest);
  const principal = parsePaise(input.principal);
  const fee = parsePaise(input.fee || "0");
  const tax = parsePaise(input.tax || "0");
  check(scales[currency] === 2 && balance && emi && rate && principal && principal <= balance &&
    fee !== null && tax !== null);
  const baseline = projection(balance, emi, rate, 1200);
  check(baseline);
  const remaining = balance - principal;
  const unchanged = projection(remaining, emi, rate, baseline.months);
  check(unchanged);
  function savings(scenario) {
    const avoided = baseline.interest - scenario.interest;
    return { ...scenario, avoided, net: avoided - fee - tax };
  }
  // For the reduced instalment, find the smallest representable EMI that
  // clears the balance by the original final month under monthly rounding.
  let low = 1;
  let high = emi;
  while (remaining && low < high) {
    const mid = Math.floor((low + high) / 2);
    if (projection(remaining, mid, rate, baseline.months)) high = mid;
    else low = mid + 1;
  }
  return { currency, baseline, remaining, upfront: principal + fee + tax,
    keepPayment: savings(unchanged),
    reducePayment: remaining ? savings(projection(remaining, high, rate, baseline.months)) : null };
}
