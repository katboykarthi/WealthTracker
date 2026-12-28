import * as XLSX from "xlsx";
import { parseHdfcStatementFile, parseStatementCsv, parseStatementRows } from "../../services/hdfcImportService";
import { parseEntryDate } from "../../utils/dateFilters";
import { reviewStatement, statementAmount, statementBatch, statementDay } from "./statement";

test.each([
  ["01/03/26", "2026-03-01"], ["31-12-2025", "2025-12-31"], ["1 April 2026", "2026-04-01"],
  ["29 Feb 2024", "2024-02-29"], ["2026-03-01", "2026-03-01"], [46023, "2026-01-01"],
  [46023.75, "2026-01-01"],
  ["2026-03-01T14:30:00Z", "2026-03-01"], ["2026-03-01T14:30:00.123+05:30", "2026-03-01"],
  ["2026-03-01 09:15:30", "2026-03-01"], ["2026-03-01, 9:15 AM", "2026-03-01"],
  ["01/03/26 14:30:00", "2026-03-01"], ["01-03-2026 02:30:45 p.m.", "2026-03-01"],
  ["1 April 2026, 09:00", "2026-04-01"], ["29 Feb 2024 23:59:59", "2024-02-29"],
  ["29-Feb-24 11:59:59 PM", "2024-02-29"], ["1/3/26 00:01", "2026-03-01"],
  ["1/3/26 11:22 Z", null], ["46023 01:00", null], ["1/3/26 10:02:61", null],
  ["2026-03-01T9:30:00", null], ["2026-03-01 24:00:00", null], ["01/03/26 13:00 PM", null],
  ["01/03/26 00:30 AM", null], ["01/03/26 02:30 PMZ", null], ["01/03/26 14:30+25:00", null],
  ["01/03/26 14:60", null], ["01/03/26 extra", null], ["29 Feb 2025 14:30", null],
  ["31/04/2026", null], ["29 Feb 2025", null], ["2026-15-02", null], ["", null], ["no date", null],
])("statement day %s", (input, expected) => {
  expect(statementDay(input)).toBe(expected);
});

test("annotated split columns, directions and balances agree or require correction", () => {
  const splitHeader = ["Txn Date & Time", "Remarks", "Withdrawal (Dr.)", "Deposit (Cr.)", "Closing Balance (INR)", "UTR No."];
  const date = "1/3/26 11:59 PM";
  const parsed = parseStatementRows([splitHeader, [date, "Fee", "1.25 (Dr.)", "", "0.25 Dr.", "001"],
    [date, "Cash", "", "4.00 Cr.", "3.75 (Cr)", "002"],
    [date, "Conflicting", "1 (Cr)", "", "2.75", ""], [date, "Reversed", "", "1 Dr.", "", ""]]);
  expect(parsed[0]).toMatchObject({ date: "2026-03-01", minor: -125, balanceMinor: -25, reference: "001", error: "" });
  expect(parsed[1]).toMatchObject({ minor: 400, balanceMinor: 375, error: "" });
  expect(parsed.slice(2).every(row => row.error)).toBe(true);
  expect(statementAmount("4 Cr. Dr.")).toBeNull();
  expect(statementAmount("-4 (Cr)")).toBeNull();
  expect(statementAmount("+4 Dr.")).toBeNull();
  expect(statementAmount("4 (Dr")).toBeNull();
});

test("a missing direction cannot create a credit or debit in the fixed bank importer", () => {
  const columns = ["Txn Date & Time", "Description", "Amount", "Dr/Cr Indicator"];
  const day = "24/12/26 17:30";
  const rows = parseStatementRows([columns, [day, "Fee", 10, ""], [day, "Cash", -5, " "],
    [day, "Truncated", 30], [day, "Refund", 8, "Cr."], [day, "Cafe", 4, "Dr."]]);
  for (const row of rows.slice(0, 3)) {
    expect(row).toMatchObject({ minor: null, error: "Check amount and direction" });
    expect(() => statementBatch([row], "Bank", "batch")).toThrow(/Invalid selection/);
  }
  expect(rows.slice(3).map(row => row.minor)).toEqual([800, -400]);
  const signed = parseStatementRows([columns.slice(0, 3), [day, "Fee", -10], [day, "Refund", 8]]);
  expect(signed.map(row => row.minor)).toEqual([-1000, 800]);
});

test("reports use the actual statement day when a month is also present", () => {
  const date = statementDay("29 February 2024");
  expect(parseEntryDate({ date, month: date.slice(0, 7) })).toEqual(new Date(2024, 1, 29));
  expect(parseEntryDate({ date: "2026-01-31", month: "2026-02" })).toEqual(new Date(2026, 1, 1));
});

test.each([
  ["-0.09", -9], ["₹1,23,456.78", 12345678], ["(123.4)", -12340], ["Rs. 5,000 Dr", -500000],
  ["Rs. 5,000 Dr.", -500000], ["5,000.25 Cr.", 500025], ["₹100.50 (Dr.)", -10050],
  ["₹100.50 (Cr.)", 10050], ["Dr. 500.25", -50025], ["Cr. 500.25", 50025],
  ["Dr. Rs. 1,234.50", -123450], ["(123.4) Dr.", -12340], ["0.00 Dr.", 0],
  ["Dr. 500 Cr.", null], ["(123.4) Cr.", null], ["+500 Dr.", null], ["500 Dr..", null],
  ["Dr.", null], ["1.001", null], ["-7 Cr", null], ["-7 Cr.", null],
  ["1,2,345", null], ["$150", null], ["2a3", null],
])("parse %s exactly", (input, expected) => expect(statementAmount(input)).toBe(expected));

const header = ["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt."];
const rows = [
  header,
  ["01/03/26", "Shop", "001", "02/03/26", "199.99", ""],
  ["02/03/26", "Shop", "002", "02/03/26", "199.99", ""],
  ["02/03/26", "Shop", "003", "02/03/26", "", "199.99"],
];

test("repeated payees retain distinct dates, directions, references and accounts", () => {
  const parsed = parseStatementRows(rows);
  const first = reviewStatement(parsed, [], [], "Everyday");
  expect(first.map(r => r.duplicate)).toEqual([false, false, false]);
  const { incomeEntries, expenseEntries } = statementBatch(first, "Everyday", "batch");
  expect(incomeEntries).toHaveLength(1);
  expect(expenseEntries).toHaveLength(2);
  expect(expenseEntries[0]).toMatchObject({ name: "Shop", currency: "INR", amount: 199.99,
    date: "2026-03-01", month: "2026-03", statement: { reference: "001" } });
  expect(new Set([...incomeEntries, ...expenseEntries].map(row => row.id)).size).toBe(3);
  expect(reviewStatement(parsed, incomeEntries, expenseEntries, " everyday ").every(r => r.duplicate)).toBe(true);
  expect(reviewStatement(parsed, incomeEntries, expenseEntries, "Other").some(r => r.duplicate)).toBe(false);
  expect(reviewStatement(parsed, [], expenseEntries, "Everyday")[2].duplicate).toBe(false);
  expect(reviewStatement([...parsed, parsed[0]], [], [], "Everyday")[3].duplicate).toBe(true);
});

test("foreign units in headers and rows cannot be posted or displayed as rupees", () => {
  const entries = parseStatementCsv("Date,Description,Amount (Rs.),Currency\n1/3/26,Shop,-10.5,USD\n1/3/26,Shop,-10.50,inr");
  expect(entries[0]).toMatchObject({ error: "Only INR values are supported", minor: null });
  expect(entries[1]).toMatchObject({ error: "", minor: -1050 });
  const rows = parseStatementCsv("Date,Description,Debit (USD),Credit (USD)\n1/3/26,Shop,9,");
  expect(rows[0]).toMatchObject({ error: "Only INR values are supported", minor: null });
  const saved = { name: "Shop", amount: 10.5, date: "2026-03-01" };
  for (const [currency, duplicate] of [["USD", false], ["  inr ", true]]) {
    expect(reviewStatement(entries, [], [{ ...saved, currency }], "Bank")[1].duplicate).toBe(duplicate);
  }
});

test("a missing bank reference on either side warns without merging different references", () => {
  const date = "2026-03-01";
  const row = { date, name: "City  Cafe", minor: -1050, reference: "A", line: 2 };
  const saved = { date, name: " city cafe ", amount: 10.5, statement: { account: "Bank", reference: "A" } };
  const review = (incoming, existing) => reviewStatement(incoming, [], existing, " bank ");
  const blank = { ...row, reference: "" };
  const unnumbered = { ...saved, statement: { account: "Bank", reference: "" } };
  expect(review([blank], [saved])[0]).toMatchObject({ duplicate: true, missingReference: true });
  expect(review([row], [unnumbered])[0]).toMatchObject({ duplicate: true, missingReference: true });
  for (const patch of [{ reference: "B" }, { ...blank, minor: 1050 }, { ...blank, minor: -1051 },
    { ...blank, name: "Other" }, { ...blank, date: "2026-03-02" }]) {
    expect(review([{ ...row, ...patch }], [saved])[0].duplicate).toBe(false);
  }
  const entries = review([blank, { ...blank, line: 3 }], [saved]);
  expect(entries.map(r => [r.duplicate, r.occurrence])).toEqual([[true, 1], [false, 2]]);
  expect(statementBatch(entries, "Bank", "new").expenseEntries[0].statement).not.toHaveProperty("missingReference");
});

test("reserve exact references before description matches regardless of file order", () => {
  const rows = parseStatementCsv("Date,Description,Amount,Ref No\n1/3/26,Cafe,-10,\n1/3/26,Renamed,-10,A");
  const saved = { date: "2026-03-01", name: "Cafe", amount: 10, statement: { account: "Bank", reference: "A" } };
  for (const inputs of [rows, [...rows].reverse()]) {
    const result = reviewStatement(inputs, [], [saved], "Bank");
    expect(result.find(r => r.reference === "A").duplicate).toBe(true);
    expect(result.find(r => !r.reference).duplicate).toBe(false);
  }
});

test("missing references use occurrence counts, including older entries", () => {
  const entries = parseStatementCsv("Date,Description,Amount\n1/3/26,Shop,-10.5\n1/3/26,SHOP,-10.50");
  const existing = [{ name: "shop", amount: 10.5, date: "2026-03-01" }];
  const reviewed = reviewStatement(entries, [], existing, "HDFC");
  expect(reviewed.map(r => r.duplicate)).toEqual([true, false]);
  const { expenseEntries } = statementBatch([reviewed[1]], "HDFC", "batch");
  expect(reviewStatement(entries, [], [...existing, ...expenseEntries], "HDFC").every(r => r.duplicate)).toBe(true);
});

test("malformed dates, ambiguous sides and invalid directions are shown without posting", () => {
  const invalid = parseStatementRows([header,
    ["31/02/26", "Shop", "", "", 3, ""], ["", "Shop", "", "", "", 5],
    ["01/01/26", "Shop", "", "", "20", "20"], ["", "Closing balance", "", "", 20, 30]]);
  expect(invalid).toHaveLength(3);
  expect(invalid.every(r => r.error)).toBe(true);
  expect(() => statementBatch(invalid, "HDFC", "batch")).toThrow();
  const single = parseStatementCsv('Date,Narration,Amount,Dr/Cr\n1/3/26,"Shop, city","1,234.50",DR\n1/3/26,Pay,-100,Cr');
  expect(single[0]).toMatchObject({ name: "Shop, city", minor: -123450 });
  expect(single[1].error).toBeTruthy();
  const dotted = parseStatementCsv([
    "Txn Date & Time,Narration,Amount,Dr./Cr.",
    "01/03/26 14:30:05,Tea,45.50,Dr.",
    "02/03/26 09:00 AM,Refund,12.00,Cr.",
    "02/03/26 10:00 AM,Conflict,10.00 Cr.,Dr.",
    "02/03/26 11:00 AM,Bad,10.00 (Dr.),Cr.",
  ].join("\n"));
  expect(dotted.slice(0, 2).map(r => [r.date, r.minor])).toEqual([["2026-03-01", -4550], ["2026-03-02", 1200]]);
  expect(dotted.slice(2).every(r => r.error)).toBe(true);
  const splitConflict = parseStatementRows([
    header,
    ["01/03/26 12:00", "Shop", "", "", "10.00 Cr.", ""],
    ["01/03/26 12:00", "Shop", "", "", "0.00 Cr.", ""],
    ["01/03/26 12:00", "Shop", "", "", "", "0.00 Dr."],
  ]);
  expect(splitConflict.every(r => r.error === "Check amount and direction")).toBe(true);
  expect(() => parseStatementCsv("name,total\nPay,23")).toThrow();
});

test.each(["xlsx", "xls"])("read synthetic %s numeric dates and amounts", async bookType => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([header, [46023, "Shop", "001", "", 3.09, ""]]));
  const buffer = XLSX.write(book, { type: "array", bookType });
  const parsed = await parseHdfcStatementFile({ name: "test." + bookType, arrayBuffer: async () => buffer });
  expect(parsed[0]).toMatchObject({ date: "2026-01-01", minor: -309, reference: "001" });
  expect(statementDay(46023 - 1462, true)).toBe("2026-01-01");
});
