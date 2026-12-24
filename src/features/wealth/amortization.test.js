import { paymentSchedule } from "./amortization";
import { calcEndDate, calcOutstanding, recordedBalance } from "../../utils/liabilityCalc";

const loan = Object.freeze({ principal: 1000, emi: 400, interest: 12, startDate: "2024-01-31", value: 725.25 });

test("each payment covers interest first and stops at the actual final amount", () => {
  const result = paymentSchedule(loan, "2024-03-30");
  expect(result.rows).toEqual([
    { date: "2024-02-29", payment: 400, interest: 10, principal: 390, balance: 610 },
    { date: "2024-03-31", payment: 400, interest: 6.1, principal: 393.9, balance: 216.1 },
    { date: "2024-04-30", payment: 218.26, interest: 2.16, principal: 216.1, balance: 0 },
  ]);
  expect(result).toMatchObject({ totalInterest: 18.26, totalPayments: 1018.26,
    outstanding: 610, endDate: "2024-04-30" });
  expect(recordedBalance(loan)).toBe(725.25);
});

test.each([["2023-12-31", 1000], ["2024-02-28", 1000], ["2024-02-29", 610],
  ["2024-03-31", 216.1], ["2024-04-30", 0], ["2040-01-01", 0]])(
  "scheduled balance on %s changes only on due days", (day, balance) => {
    expect(calcOutstanding(loan, day)).toBe(balance);
    expect(calcEndDate(loan.principal, loan.emi, loan.startDate, loan.interest)).toBe("2024-04-30");
  });

test("interest is rounded half up to paise each month and a final EMI may be smaller", () => {
  const result = paymentSchedule({ ...loan, principal: "0.50", emi: "0.26" });
  expect(result.rows[0]).toMatchObject({ interest: 0.01, principal: 0.25, balance: 0.25 });
  expect(result.rows[1]).toMatchObject({ interest: 0, payment: 0.25, balance: 0 });
  const zero = paymentSchedule({ ...loan, interest: 0, principal: 0.07, emi: 0.01 });
  expect(zero.rows).toHaveLength(7);
  expect(zero.totalInterest).toBe(0);
});

test.each([{ interest: -1 }, { interest: "bad" }, { emi: 10 }, { emi: 9 },
  { startDate: "2024-02-30" }, { startDate: "9999-12-01" }, { emi: "0.001" },
  { interest: 0, emi: 0.01, principal: 999999999999 }])("unsafe projections explain why they cannot run %j", input => {
  expect(paymentSchedule({ ...loan, ...input }).error).toBeTruthy();
  expect(calcOutstanding({ ...loan, ...input })).toBeNull();
});

test("a long schedule reconciles principal, interest and every closing balance", () => {
  const result = paymentSchedule({ ...loan, principal: 1000000, emi: 9000, interest: "8.75" });
  const paise = number => Math.round(number * 100);
  let left = 100000000, paid = 0;
  for (const row of result.rows) {
    expect(paise(row.payment)).toBe(paise(row.interest) + paise(row.principal));
    left -= paise(row.principal);
    paid += paise(row.payment);
    expect(paise(row.balance)).toBe(left);
  }
  expect(left).toBe(0);
  expect(paid).toBe(paise(result.totalPayments));
  expect(paid).toBe(100000000 + paise(result.totalInterest));
});
