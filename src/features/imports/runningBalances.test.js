import * as XLSX from "xlsx";
import { parseHdfcStatementFile, parseStatementRows } from "../../services/hdfcImportService";
import { runningBalances } from "./runningBalances";
import { detectReport, layout, normalizeReport } from "./reports";
import { reviewStatement, statementBatch } from "./statement";

const header = ["Date", "Narration", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance (Rs.)"];
const opening = ["", "Opening Balance", "", "", "20.00 DR"];
const buy = ["01/03/24", "Purchase", "10.05", "", "30.05 DR"];
const credit = ["02/03/24", "Received", "", "30.05", "0"];
const closing = ["", "Closing Balance", "", "", 0];
const run = (...rows) => runningBalances(parseStatementRows([header, ...rows]));
function mapped(rows, bank = true, extra = {}) {
  const detected = detectReport(rows, bank);
  return normalizeReport({ rows }, { ...detected, ...layout(rows[detected.index], detected.report), ...extra });
}

test.each(["xls", "xlsx"])("checks real %s cells, overdrafts and zero across a full statement", async bookType => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([header, opening, buy, credit, closing]));
  const rows = await parseHdfcStatementFile({ name: "example." + bookType,
    arrayBuffer: async () => XLSX.write(book, { bookType, type: "array" }) });
  expect(rows).toHaveLength(2);
  expect(runningBalances(rows)).toMatchObject({ state: "match", checked: 2, openingMinor: -2000, closingMinor: 0 });
  const batch = statementBatch(reviewStatement(rows, [], [], "Demo"), "Demo", "new");
  expect(JSON.stringify(batch)).not.toMatch(/balanceMinor|openingMinor|closingMinor/);
});

test("mapped bank and cash ledger preserve original lines, reverse order and explicit summaries", () => {
  const rows = [["Demo"], ["Vch Date", "Particular", "Dr Amt", "Cr Amt", "Running Bal"], closing, credit, [], buy, opening];
  for (const bank of [true, false]) {
    const entries = mapped(rows, bank);
    expect(entries.map(row => row.line)).toEqual([4, 6]);
    expect(runningBalances(entries)).toMatchObject({ state: "match", newestFirst: true, checked: 2 });
    const wrong = [...rows];
    wrong[3] = [...credit.slice(0, 4), "0.01"];
    expect(runningBalances(mapped(wrong, bank)).differences[0]).toEqual({ line: 4, expected: 0, actual: 1 });
  }
});

test("first movement and closing discrepancies cannot cancel out", () => {
  const result = run(["", "Opening Balance", "", "", "-19.99"], buy, credit, ["", "Closing Balance", "", "", "0.01"]);
  expect(result.state).toBe("mismatch");
  expect(result.differences).toEqual([{ line: 3, expected: -3004, actual: -3005 }, { line: "closing", expected: 0, actual: 1 }]);
});

test("missing and ambiguous values stay distinct from matching zero", () => {
  expect(run(credit, buy)).toMatchObject({ state: "match", checked: 1, newestFirst: true });
  expect(run(credit).state).toBe("incomplete");
  expect(() => mapped([[...header, "Balance"], [...credit, "0"]])).toThrow(/one running balance/);
  expect(run(opening, buy)).toMatchObject({ state: "match", checked: 1 });
  expect(run(buy, credit, buy).state).toBe("incomplete");
  expect(run(opening, opening, buy, credit).state).toBe("incomplete");
  for (const bad of ["", "-", "9.999", null]) {
    expect(run(buy, [...credit.slice(0, 4), bad]).state).toBe("incomplete");
  }
  expect(runningBalances(parseStatementRows([header.slice(0, 4), buy.slice(0, 4)]))).toBeNull();
  expect(runningBalances(parseStatementRows([[...header, "Balance"], [...buy, 4]])).state).toBe("incomplete");
  expect(runningBalances(parseStatementRows([[...header.slice(0, 4), "Balance (USD)"], buy, credit])).state).toBe("incomplete");
});

test("same-day file order uses balances only when unambiguous", () => {
  const sameDay = [buy[0], ...credit.slice(1)];
  expect(run(sameDay, buy)).toMatchObject({ state: "match", newestFirst: true });
  expect(run(buy, [buy[0], "Reverse", "", "10.05", "-20"]).state).toBe("incomplete");
  expect(run(
    ["", "Opening Balance", "", "", "20.00 Dr."],
    ["01/03/24 14:30", "Purchase", "10.05 Dr.", "", "30.05 Dr."],
    ["02/03/24 09:00 AM", "Received", "", "30.05 Cr.", "0.00 Dr."],
  )).toMatchObject({ state: "match", checked: 2, openingMinor: -2000, closingMinor: 0 });
});

const feeHeader = ["Trade No.", "Traded Date", "Trading Symbol", "Buy Sell Type", "Trade Qty", "Traded Rate",
  "Brokerage (Rs.)", "STT", "Exchange Transaction Charges", "Stamp Duty", "SEBI Fees", "GST"];
const trade = ["A1", "2024-03-01", "DEMO", "B", "2", "100", "1.01", "0.13", "0.12", "0.04", 0, "0.20"];

test("use itemized charges only with explicit review, or one total", () => {
  const rows = [feeHeader, trade];
  expect(() => mapped(rows, false)).toThrow(/fees/);
  expect(() => mapped(rows, false, { zeroFees: true })).toThrow(/fees/);
  expect(mapped(rows, false, { combineFees: true })[0].trade.feeMinor).toBe(150);
  expect(mapped([[...feeHeader, "Total Charges"], [...trade, "1.60"]], false)[0].trade.feeMinor).toBe(160);
  const { mapping, headers } = layout(feeHeader, "trade_book");
  expect(() => mapped(rows, false, { mapping: { ...mapping, fee: headers[6] } })).toThrow(/itemized/);
});

test.each(["CGST", "Brokerage", "Handling charges", "Other tax", "Exchange charges"])("require a single total for overlapping or unknown %s", label => {
  expect(() => mapped([[...feeHeader, label], [...trade, "1"]], false, { combineFees: true })).toThrow(/overlapping/);
});

test.each(["", "-", "-1", "0.001", "bad"])("do not silently treat charge %s as zero", value => {
  const row = mapped([feeHeader, [...trade.slice(0, -1), value]], false, { combineFees: true })[0];
  expect(row.error).toMatch(/fees/);
});
