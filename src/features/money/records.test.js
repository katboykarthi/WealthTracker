import { buildCashRecord, payoutMonths, savingsRate } from "./records";
import { cashAmount, cashTotals, investmentIncome, selectCash } from "./cashFlow";
import { parsePaise } from "../../utils/amounts";
import { buildMonthlyTrendData, filterByRange, getDateRangeForMonth, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance, formatCurrency } from "../../utils/formatting";

const input = { currency: "INR", name: "Rent", amount: "100.10", month: "2024-02", notes: "March posting" };

test("an explicit stock link preserves statement fields, distinguishes ID types and clears on reclassification", () => {
  const holding = { id: 0, typeId: "stocks", currency: "INR", trades: [{ kind: "buy", date: "2024-01-01" }] };
  const record = { id: "credit", name: input.name, currency: "INR", amount: 100.1, date: "2024-02-29",
    statement: { account: "Example", reference: "one" }, notes: input.notes };
  const form = { ...input, incomeType: "dividend", paidOn: record.date, record, linkedAssetId: 0, holdings: [holding] };
  const { entry } = buildCashRecord(form);
  expect(entry).toEqual({ ...record, incomeType: "dividend", linkedAssetId: 0 });
  for (const change of [{ incomeType: "interest" }, { treatment: "transfer" }, { treatment: "refund", credit: true },
    { linkedAssetId: null }]) {
    expect(buildCashRecord({ ...form, record: entry, ...change }).entry).not.toHaveProperty("linkedAssetId");
  }
  for (const change of [{ linkedAssetId: "0" }, { holdings: [] }, { holdings: [holding, holding] },
    { holdings: [{ ...holding, currency: "USD" }] }, { paidOn: "2023-12-31" }]) {
    expect(buildCashRecord({ ...form, ...change }).error).toMatch(/stock/);
  }
});

test("monthly investment income keeps undated entries separate and excludes refunds and other units", () => {
  const dividend = { incomeType: "dividend", date: "2024-02-29", amount: "0.1" };
  const rows = [dividend, { ...dividend, incomeType: "interest", amount: 0.2 },
    { ...dividend, currency: "USD" }, { ...dividend, cashTreatment: "refund" },
    { ...dividend, date: "2024-03-01", amount: "bad" }, { ...dividend, date: null }];
  expect(payoutMonths(rows, "INR")).toEqual([
    { month: "2024-03", total: null, dividends: null, interest: 0 },
    { month: "2024-02", total: 0.3, dividends: 0.1, interest: 0.2 },
    { month: "", total: 0.1, dividends: 0.1, interest: 0 },
  ]);
});

test("changing the type on a statement preserves the payment, source, date and identity", () => {
  const record = { id: "bank/3", name: "Bank", amount: 100.1, currency: "INR", date: "2024-02-29",
    statement: { account: "Savings", reference: "012" }, notes: input.notes };
  const { entry } = buildCashRecord({ ...input, record, name: record.name, incomeType: "interest", paidOn: record.date });
  expect(entry).toEqual({ ...record, incomeType: "interest" });
  expect(buildCashRecord({ ...input, record: entry, paidOn: "2024-02-10" }).entry.date).toBe("2024-02-10");
  expect(buildCashRecord({ ...input, record: entry, paidOn: "2024-03-01" }).entry)
    .toMatchObject({ date: "2024-03-01", month: "2024-03" });
});

test.each(["", "2023-02-29", "2024-04-31", "2999-01-01"])("invalid payment day %s is rejected", paidOn => {
  expect(buildCashRecord({ ...input, incomeType: "interest", paidOn }).error).toBeTruthy();
});

test("investment income groups exact receipts once per source, period and currency", () => {
  const dividend = { name: "Acme", incomeType: "dividend", currency: "USD", amount: "0.10", date: "2024-02-29" };
  const rows = [dividend, { ...dividend, amount: 0.2 },
    { ...dividend, name: "Bank", incomeType: "interest", amount: "0.01" },
    { ...dividend, cashTreatment: "transfer" }, { ...dividend, cashTreatment: "refund" },
    { ...dividend, incomeType: "salary", amount: 1 }, { ...dividend, currency: "INR" },
    { ...dividend, date: "2024-03-01" }];
  const feb = filterByRange(rows, getDateRangeForMonth("2024-02"));
  expect(investmentIncome(feb, "USD")).toEqual({ total: 0.31, dividends: 0.3, interest: 0.01,
    sources: [{ name: "Acme", count: 2, amount: 0.3 }, { name: "Bank", count: 1, amount: 0.01 }] });
  expect(investmentIncome(feb, "INR").total).toBe(0.1);
  expect(cashTotals(selectCash(feb, [], "USD").incomes, []).income).toBe(1.31);
  expect(investmentIncome([{ ...dividend, cashTreatment: "refund" }], "USD")).toBeNull();
  expect(investmentIncome([dividend, { ...dividend, incomeType: "interest", amount: "bad" }], "USD"))
    .toMatchObject({ dividends: 0.1, interest: null, total: null });
});

test("INR and USD are available before the first record and after the last deletion", () => {
  expect(selectCash([], [], "USD")).toEqual({ units: ["INR", "USD"], currency: "USD", incomes: [], expenses: [] });
  expect(selectCash([], [], undefined).currency).toBe("INR");
  expect(selectCash([], [{ amount: 1 }], "USD").expenses).toEqual([]);
});

test("existing other currencies remain selectable without duplicating INR or USD", () => {
  const book = { events: [{ kind: "budget", currency: "GBP" }, { kind: "template", currency: "SGD" }] };
  const selected = selectCash([{ currency: " usd " }, { currency: "EUR" }], [], "GBP", book);
  expect(selected.units).toEqual(["INR", "USD", "EUR", "GBP", "SGD"]);
  expect(selected.currency).toBe("GBP");
  expect(selected.incomes).toEqual([]);
});

test.each([
  ["0.01", 1], ["0.29", 29], ["1.2", 120], ["001.00", 100], ["999999999999.00", 99999999999900],
])("parses %s as integer paise", (text, expected) => {
  expect(parsePaise(text)).toBe(expected);
});

test.each(["", "-1", "0", "1.005", "100e3", "Infinity", "999999999999.01", "12x", "2.5.0"])(
  "rejects invalid or nonpositive cash amount %s", amount => {
    expect(buildCashRecord({ ...input, amount }).error).toBeTruthy();
  }
);

test("the Firestore boundary still uses major units and a calendar date", () => {
  expect(buildCashRecord({ ...input, incomeType: "rental" }).entry).toMatchObject({
    amount: 100.1, month: "2024-02", date: "2024-02-01", currency: "INR", incomeType: "rental",
  });
});

test.each(["2024-13", "2024-00", "", "2024-2"])("rejects invalid month %s", month => {
  expect(getDateRangeForMonth(month)).toBeNull();
  expect(buildCashRecord({ ...input, month }).error).toBeTruthy();
});

test.each([
  { date: "2024-02-29" },
  { month: "2024-02", date: "2024-02-29" },
  { month: "2024-02", date: "2024-03-01T02:00:00.000Z" },
  { month: "2024-02" },
  {},
])("a notes-only change keeps the date, identity and source of %j", fields => {
  const record = { ...fields, id: "batch/72", name: "J's", amount: 100.1, currency: "INR",
    statement: { account: "Bank", reference: "002" }, notes: "Old" };
  const { entry } = buildCashRecord({ ...input, record, name: record.name, month: fields.date || fields.month ? input.month : "" });
  expect(entry).toEqual({ ...record, notes: input.notes });
});

test("changing reporting month moves only the chosen entry and preserves its reference", () => {
  const record = { id: 0, date: "2023-12-19", statement: { reference: "abc" } };
  const { entry } = buildCashRecord({ ...input, record });
  expect(entry).toMatchObject({ id: 0, date: "2024-02-01", month: "2024-02", statement: record.statement });
  expect(record.date).toBe("2023-12-19");
  expect(filterByRange([entry, record], getDateRangeForMonth(input.month))).toEqual([entry]);
});

test("invalid dates do not become chart labels or leak into individual months", () => {
  const invalid = { month: "invalid", amount: 10 };
  expect(parseEntryDate(invalid)).toBeNull();
  expect(filterByRange([invalid], getDateRangeForMonth("2024-02"), { includeUndated: false })).toEqual([]);
  expect(buildMonthlyTrendData([invalid], [])).toEqual([]);
});

test("cash flow shows small amounts, negative net and no percentage with zero income", () => {
  expect(formatBalance(0.01)).toBe("₹0.01");
  expect(formatBalance(1234567.89, "INR", true)).toBe("+₹12,34,567.89");
  expect(formatBalance(-0.001, "INR", true)).toBe("₹0");
  expect(formatBalance(-45000.09)).toBe("−₹45,000.09");
  expect(savingsRate(0, 45)).toBe("—");
  expect(savingsRate(100, 120)).toBe("-20.0%");
});

test("all time and monthly totals reconcile string and numeric amounts without converting currencies", () => {
  const date = "2026-01-04";
  const incomes = [{ date, amount: "0.10" }, { date, amount: 0.2, currency: "inr" },
    { date, amount: "12.05", currency: " USD " }, { currency: "USD", amount: "1" }];
  const expenses = [{ date, amount: "0.31" }, { date, amount: 5.25, currency: "USD" }];
  const local = selectCash(incomes, expenses, "absent");
  expect(local.currency).toBe("INR");
  expect(local.units).toEqual(["INR", "USD"]);
  const balances = { income: 0.3, expense: 0.31, net: -0.01 };
  expect(cashTotals(local.incomes, local.expenses)).toEqual(balances);
  expect(buildMonthlyTrendData(local.incomes, local.expenses)).toEqual([{ month: "Jan 2026", ...balances }]);
  expect(savingsRate(balances.income, balances.expense)).toBe("-3.3%");
  const foreign = selectCash(incomes, expenses, "USD");
  expect(foreign.incomes[0]).toBe(incomes[2]);
  expect(cashTotals(foreign.incomes, foreign.expenses)).toEqual({ income: 13.05, expense: 5.25, net: 7.8 });
  expect(buildMonthlyTrendData(foreign.incomes, foreign.expenses)[0].net).toBe(6.8);
  expect(cashTotals(incomes, expenses).net).toBeNull();
  expect(formatCurrency(0.25, "USD")).toBe("USD 0.25");
  expect(formatCurrency(1300, "USD")).toBe("USD 1.3K");
});

test.each([undefined, null, "", "  ", false, [3], {}, "1.234", -1, "100e2", NaN, Infinity, 1000000000000])(
  "unreadable amount %j blocks only affected totals", amount => {
    const income = [{ amount: 10 }];
    const expense = [{ amount: 5 }, { amount }];
    expect(cashAmount({ amount })).toBeNull();
    expect(cashTotals(income, expense)).toEqual({ income: 10, expense: null, net: null });
    expect(cashTotals(expense, income)).toEqual({ income: null, expense: 10, net: null });
    expect(savingsRate(10, null)).toBe("—");
    expect(savingsRate(null, 10)).toBe("—");
  }
);

test("invalid rows affect their month, stored zero is valid and unsafe totals are unavailable", () => {
  const jan = { month: "2026-01", amount: "0.00" };
  const feb = { month: "2026-02" };
  expect(buildMonthlyTrendData([jan, feb], [jan])).toEqual([
    { month: "Jan 2026", income: 0, expense: 0, net: 0 },
    { month: "Feb 2026", income: null, expense: 0, net: null },
  ]);
  const large = Array.from({ length: 91 }, () => ({ amount: "999999999999.00" }));
  expect(cashTotals(large, [])).toEqual({ income: null, expense: 0, net: null });
});
