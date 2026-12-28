import { comparePrepayment } from "./prepayment";

const loan = Object.freeze({ principal: 2000, value: 1000, emi: 400, interest: 12 });
test("prepayment counts future days at each rate and carries past resets into today's balance", () => {
  const terms = { ...loan, startDate: "2024-01-31", firstEmiDate: "2024-02-15",
    rateChanges: [{ date: "2024-02-02", rate: 36.5 }, { date: "2024-02-10", rate: 0 }] };
  const input = { principal: "250" };
  const result = comparePrepayment(terms, input, "2024-02-05");
  expect(result.baseline.interest).toBe(500);
  expect(result.keepPayment).toMatchObject({ interest: 375, avoided: 125 });
  expect(result.reducePayment).toMatchObject({ interest: 375, avoided: 125 });
  expect(comparePrepayment(terms, input, "2024-02-10").baseline.interest).toBe(0);
});
test("use only future explicit EMIs and count remaining days from the comparison date", () => {
  const terms = { ...loan, startDate: "2024-01-01", firstEmiDate: "2024-02-10",
    subsequentEmiDates: ["2024-03-01", "2024-03-16"], interest: 36.5, rateChanges: [{ month: "2024-04", rate: 0 }] };
  const input = { principal: "250" };
  const result = comparePrepayment(terms, input, "2024-02-20");
  expect(result.baseline.interest).toBe(1915);
  expect(result.keepPayment).toMatchObject({ months: 2, interest: 1286, avoided: 629 });
  expect(result.reducePayment.months).toBe(3);
  expect(comparePrepayment(terms, input, "2024-03-01").baseline.interest).toBe(1500);
  expect(comparePrepayment(terms, input, "2024-03-16").baseline.interest).toBe(0);
});
test("prepayment counts only days still left before the first EMI and resumes monthly periods", () => {
  const terms = { ...loan, startDate: "2024-01-01", firstEmiDate: "2024-03-01",
    rateChanges: [{ month: "2024-03", rate: 36.5 }, { month: "2024-04", rate: 0 }] };
  const input = { principal: "250" };
  const result = comparePrepayment(terms, input, "2024-02-20");
  expect(result.baseline.interest).toBe(1000);
  expect(result.keepPayment.avoided).toBe(250);
  expect(result.reducePayment.interest).toBe(750);
  expect(comparePrepayment(terms, input, "2024-03-01").baseline.interest).toBe(0);
  expect(() => comparePrepayment(terms, input, "2023-12-31")).toThrow();
});
test("compare the same future rates for all repayment options from the saved balance", () => {
  const record = { ...loan, startDate: "2024-01-01",
    rateChanges: [{ month: "2024-03", rate: 24 }, { month: "2024-04", rate: 0 }] };
  const input = { principal: "250", fee: "2" };
  const result = comparePrepayment(record, input, "2024-01-31");
  expect(result.baseline.interest).toBe(2220);
  expect(result.keepPayment).toMatchObject({ months: 2, interest: 1465, avoided: 755, net: 555 });
  expect(result.reducePayment.months).toBe(3);
  expect(result.reducePayment.net).toBe(2020 - result.reducePayment.interest);
  expect(comparePrepayment(record, input, "2024-04-30").baseline.interest).toBe(0);
});
test("compares the saved balance under fixed EMI and fixed term with explicit costs", () => {
  const result = comparePrepayment(loan, { principal: "250", fee: "2", tax: "0.25" });
  expect(result.baseline).toEqual({ months: 3, interest: 1826, emi: 40000 });
  expect(result.upfront).toBe(25225);
  expect(result.keepPayment).toEqual({ months: 2, interest: 1108, emi: 40000, avoided: 718, net: 493 });
  expect(result.reducePayment.months).toBe(3);
  const { emi, interest, net } = result.reducePayment;
  expect(net).toBe(1826 - interest - 225);
  // Independent exact integer check for a monthly rate of 1%.
  function end(payment) {
    let balance = 75000;
    for (let i = 0; i < 3; i++) balance += Math.floor((balance + 50) / 100) - payment;
    return balance;
  }
  expect(end(emi)).toBeLessThanOrEqual(0);
  expect(end(emi - 1)).toBeGreaterThan(0);
});
test("settlement, zero interest and charges greater than the interest saving", () => {
  const result = comparePrepayment({ ...loan, interest: 0 }, { principal: "1000", fee: "5" });
  expect(result.reducePayment).toBeNull();
  expect(result.keepPayment).toEqual({ emi: 0, interest: 0, months: 0, avoided: 0, net: -500 });
});
test.each([{ principal: "1000.01" }, { principal: "0" }, { principal: "100", fee: "1.001" },
  { principal: "50", tax: "-1" }])("reject invalid prepayment %#", input => {
  expect(() => comparePrepayment(loan, input)).toThrow();
});
test("refuses a missing rate and loans with no payoff", () => {
  for (const patch of [{ emi: 1 }, { interest: "" }, { currency: "JPY" }]) {
    expect(() => comparePrepayment({ ...loan, ...patch }, { principal: "1" })).toThrow();
  }
});
