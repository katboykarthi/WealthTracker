import { paymentSchedule } from "./amortization";
import { calcEndDate, calcOutstanding, recordedBalance } from "../../utils/liabilityCalc";

const loan = Object.freeze({ principal: 1000, emi: 400, interest: 12, startDate: "2024-01-31", value: 725.25 });

test("a regular monthly period weights rates over leap February and switches on the next boundary", () => {
  const rateChanges = [{ date: "2024-02-10", rate: 24 }, { date: "2024-02-29", rate: 0 }];
  const result = paymentSchedule({ ...loan, rateChanges }, "2024-02-29");
  expect(result.rows[0]).toMatchObject({ interest: 16.55, rateParts: [
    { annualRate: "12", days: 10 }, { annualRate: "24", days: 19 },
  ] });
  expect(result.rows[1]).toMatchObject({ annualRate: "0", interest: 0 });
  expect(result.outstanding).toBe(616.55);
  expect(result.totalInterest).toBe(16.55);
});

test("three daily segments of half, one and half a paise round once for an explicit EMI", () => {
  const rateChanges = [{ date: "2024-02-01", rate: 73 }, { date: "2024-02-02", rate: 36.5 }];
  const result = paymentSchedule({ ...loan, principal: 5, interest: 36.5, firstEmiDate: "2024-02-03", rateChanges });
  expect(result.rows[0].rateParts.map(part => part.days)).toEqual([1, 1, 1]);
  expect(result.totalInterest).toBe(0.02);
  expect(result.totalPayments).toBe(5.02);
});

test("a rate starting on or after payoff has no accrual period", () => {
  for (const date of ["2024-04-30", "2024-05-01"]) {
    expect(paymentSchedule({ ...loan, rateChanges: [{ date, rate: 0 }] }).error).toMatch(/final payment/);
  }
});

test("consecutive dates count actual days once and resume monthly on the last anchor", () => {
  const terms = { ...loan, firstEmiDate: "2024-02-15", subsequentEmiDates: ["2024-03-31"], interest: 36.5 };
  const result = paymentSchedule(terms, "2024-03-30");
  expect(result.rows.map(row => [row.date, row.days, row.interest])).toEqual([
    ["2024-02-15", 15, 15], ["2024-03-31", 45, 27.68], ["2024-04-30", undefined, 7.38],
  ]);
  expect(result.outstanding).toBe(615);
  expect(paymentSchedule(terms, "2024-03-31").outstanding).toBe(242.68);
});

test("two instalments in a month and a gap use the correct due month's rate", () => {
  const terms = { ...loan, firstEmiDate: "2024-02-15", subsequentEmiDates: ["2024-02-16", "2024-05-01"],
    rateChanges: [{ month: "2024-02", rate: 36.5 }, { month: "2024-04", rate: 0 }] };
  expect(paymentSchedule(terms).rows.map(row => [row.days, row.interest])).toEqual([
    [15, 15], [1, 0.62], [75, 0],
  ]);
  expect(paymentSchedule({ ...terms, emi: 600 }).error).toMatch(/after the estimated final/);
});

test("short opening period uses actual days only once, then the first EMI day each month", () => {
  const terms = { ...loan, firstEmiDate: "2024-02-15", interest: 36.5 };
  const result = paymentSchedule(terms, "2024-02-14");
  expect(result).toMatchObject({ openingDays: 15, outstanding: 1000, endDate: "2024-04-15" });
  expect(result.rows[0]).toMatchObject({ date: "2024-02-15", interest: 15, balance: 615 });
  expect(result.rows[1]).toMatchObject({ date: "2024-03-15", interest: 18.71 });
  expect(paymentSchedule(terms, "2024-02-15").outstanding).toBe(615);
});

test("long first period includes leap day, takes the due month's rate and preserves the 31st", () => {
  const result = paymentSchedule({ ...loan, firstEmiDate: "2024-03-31",
    rateChanges: [{ month: "2024-03", rate: 36.5 }, { month: "2024-04", rate: 0 }] });
  expect(result.openingDays).toBe(60);
  expect(result.rows.map(row => [row.date, row.interest])).toEqual([
    ["2024-03-31", 60], ["2024-04-30", 0], ["2024-05-31", 0],
  ]);
});

test("one day rounds a half paise up and a long opening charge can exceed the EMI", () => {
  const tiny = paymentSchedule({ ...loan, firstEmiDate: "2024-02-01", principal: 5, interest: 36.5 });
  expect(tiny.rows[0].interest).toBe(0.01);
  expect(paymentSchedule({ ...loan, emi: 15, firstEmiDate: "2024-04-01" }).error).toContain("2024-04-01");
});

test("apply changes by due month without replacing the saved balance", () => {
  const rateChanges = [{ month: "2024-03", rate: "24" }, { month: "2024-04", rate: 0 }];
  const result = paymentSchedule({ ...loan, rateChanges }, "2024-03-31");
  expect(result.rows.map(row => [row.annualRate, row.interest, row.balance])).toEqual([
    ["12", 10, 610], ["24", 12.2, 222.2], ["0", 0, 0],
  ]);
  expect(result).toMatchObject({ outstanding: 222.2, totalInterest: 22.2, totalPayments: 1022.2 });
  expect(recordedBalance({ ...loan, rateChanges })).toBe(725.25);
});

test("carry the last rate across years and reject an EMI that stops covering interest", () => {
  const rateChanges = [{ month: "2024-12", rate: "2.1234567890123456" }];
  const result = paymentSchedule({ ...loan, startDate: "2024-11-30", rateChanges });
  expect(result.rows[1]).toMatchObject({ date: "2025-01-30", annualRate: rateChanges[0].rate });
  expect(paymentSchedule({ ...loan, rateChanges: [{ month: "2024-03", rate: 900 }] }).error).toContain("2024-03-31");
});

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
