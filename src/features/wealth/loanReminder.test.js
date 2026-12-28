import { paymentSchedule } from "./amortization";
import { loanReminder } from "./loanReminder";

const loan = { principal: 1000, emi: 400, interest: 12, startDate: "2024-01-31", value: 725.25 };
const reminder = (day, changes = {}) => {
  const record = { ...loan, ...changes };
  return loanReminder(record, paymentSchedule(record, day), day);
};

test("the final reminder includes the split interest from earlier instalments", () => {
  const rateChanges = [{ date: "2024-02-10", rate: 24 }, { date: "2024-02-29", rate: 0 }];
  expect(reminder("2024-04-29", { rateChanges })).toMatchObject({ payment: 216.55, days: 1 });
});

test("reminders skip months without an explicit payment and then return to monthly dates", () => {
  const terms = { firstEmiDate: "2024-02-15", subsequentEmiDates: ["2024-04-30"] };
  expect(reminder("2024-03-15", terms)).toMatchObject({ date: "2024-04-30", days: 46 });
  expect(reminder("2024-05-01", terms)).toMatchObject({ date: "2024-05-30" });
});

test("the reminder follows the first EMI date and the new monthly anchor", () => {
  const terms = { firstEmiDate: "2024-02-15" };
  expect(reminder("2024-02-14", terms)).toMatchObject({ days: 1, date: "2024-02-15" });
  expect(reminder("2024-02-16", terms)).toMatchObject({ date: "2024-03-15" });
});

test("uses the original month-end anchor and the smaller final payment", () => {
  expect(reminder("2024-04-29", { rateChanges: [{ month: "2024-03", rate: 24 },
    { month: "2024-04", rate: 0 }] })).toMatchObject({ date: "2024-04-30", payment: 222.2 });
  expect(reminder("2024-02-28")).toEqual({ date: "2024-02-29", payment: 400, days: 1, recorded: false });
  expect(reminder("2024-02-29")).toMatchObject({ date: "2024-02-29", days: 0 });
  expect(reminder("2024-03-01")).toMatchObject({ date: "2024-03-31", days: 30 });
  expect(reminder("2024-04-30")).toMatchObject({ date: "2024-04-30", payment: 218.26, days: 0 });
});

test("shows same-day payments for review without treating them as settlement", () => {
  const date = "2024-02-29";
  const payments = ["charge", "balance", "prepayment"].map(kind => ({ kind, date }));
  payments.push({ kind: "payment", date: "2024-02-28" });
  expect(reminder(date, { payments }).recorded).toBe(false);
  expect(reminder(date, { payments: [...payments, { kind: "payment", date }] }))
    .toMatchObject({ date, recorded: true, payment: 400 });
});

test("does not prompt for a settled balance or unusable schedule", () => {
  for (const change of [{ value: 0 }, { value: "bad" }, { emi: 0 }, { startDate: "" }]) {
    expect(reminder("2024-02-28", change)).toBeNull();
  }
  expect(reminder("2024-05-01", { value: 0 })).toBeNull();
});

test("respects manual end dates and flags residual balances after scheduled payoff", () => {
  expect(reminder("2024-05-01").review).toMatch(/saved balance/);
  const endDate = "2024-02-29";
  expect(reminder(endDate, { endDate }).date).toBe(endDate);
  expect(reminder("2024-03-01", { endDate }).review).toMatch(/saved balance/);
  expect(reminder("2024-03-01", { endDate, endDateEstimated: true }).date).toBe("2024-03-31");
  expect(reminder("2024-03-01", { endDate: "2024-03-10" }).review).toMatch(/end date/);
});
