import { buildCashRecord, savingsRate } from "./records";
import { parsePaise } from "../../utils/amounts";
import { buildMonthlyTrendData, filterByRange, getDateRangeForMonth, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";

const input = { currency: "INR", name: "Rent", amount: "100.10", month: "2024-02", notes: "March posting" };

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
