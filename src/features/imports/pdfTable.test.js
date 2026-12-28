import { parsePdfPages } from "./pdfTable";
import { statementBatch } from "./statement";

const token = (str, x, y) => ({ str, width: str.length * 5, transform: [10, 0, 0, 10, x, y] });
const line = (y, values) => values.flatMap((value, i) => value ? [token(value, 10 + i * 100, y)] : []);
const header = ["Date", "Narration", "Ref No", "Debit", "Credit", "Balance"];
const first = ["01/02/24", "Deposit", "A", "", "1,000.10", "1,100.10"];
const second = ["02/02/24", "Lunch", "B", "8.20", "", "1,091.90"];
const page = (row, titles = header) => [...line(100, titles), ...line(80, row), token("Page 1 of 2", 10, 15)];

test("sorts text positions, ignores bank details and page labels, checks running balances across pages", () => {
  const rows = parsePdfPages([[token("Private client", 10, 160), ...page(first).reverse()], page(second)]);
  expect(rows[0]).toMatchObject({ date: "2024-02-01", page: 1, minor: 100010, reference: "A", line: 1 });
  expect(rows[1]).toMatchObject({ name: "Lunch", page: 2, minor: -820, reference: "B", line: 2 });
  expect(JSON.stringify(statementBatch(rows, "Test", "batch"))).not.toMatch(/page|Private client/);
  expect(parsePdfPages([page(second), page(first)])[0].minor).toBe(-820);
});

test("reads a combined cheque reference and requires the labeled PDF direction", () => {
  const titles = ["Txn Date", "Description", "Ref No./Cheque No.", "Amount", "Dr/Cr Indicator"];
  const payment = direction => page(["01-Feb-2024", "Payment", "007", "15", direction], titles);
  expect(parsePdfPages([payment("DR")])[0]).toMatchObject({ reference: "007", minor: -1500 });
  expect(() => parsePdfPages([payment("")])).toThrow();
});

test("accepts signed amounts, explicit direction and multi-token narration", () => {
  const items = page(["2024-02-01", "Bus", "-12.00"], ["Date", "Details", "Amount"]);
  items.push(token("ride", 135, 80.5));
  expect(parsePdfPages([items])[0]).toMatchObject({ name: "Bus ride", minor: -1200 });
  const directed = ["Txn Date", "Description", "Amount", "Dr/Cr"];
  expect(parsePdfPages([page(["01-Jan-2024", "Payment", "10", "DR"], directed)])[0].minor).toBe(-1000);
  expect(() => parsePdfPages([page(["01-Jan-2024", "Payment", "10", ""], directed)])).toThrow();
  const timed = ["Txn Date & Time", "Description", "Amount", "Dr./Cr.", "Balance"];
  expect(parsePdfPages([page(["01-Jan-2024 14:30", "Fee", "10.25", "Dr.", "90.00 Dr."], timed)])[0])
    .toMatchObject({ date: "2024-01-01", minor: -1025 });
  expect(() => parsePdfPages([page(["01-Jan-2024 14:30", "Conflict", "10.25 Cr.", "Dr.", "90.00 Dr."], timed)])).toThrow();
});

test.each([
  ["missing table", [[token("Only a title", 10, 100)]]],
  ["scanned page", [page(first), []]],
  ["currency", [[token("Currency USD", 10, 140), ...page(first)]]],
  ["column change", [page(first), page(second, [...header.slice(0, 5), "Currency"])]],
  ["two amounts", [page(["01/01/24", "Invalid", "X", "1", "2", "500"])]],
  ["invalid date", [page(["31/02/24", ...first.slice(1)])]],
  ["balance mismatch", [page(first), page([...second.slice(0, 5), "1091.91"])]],
  ["wrapped text", [[...page(first), token("continued", 110, 62)]]],
  ["misaligned amount", [[...page([...first.slice(0, 4), "", "1,100.10"]), token("10", 355, 80)]]],
  ["transaction before headings", [[...line(120, first), ...page(second)]]],
])("stops the whole import on %s", (_, pages) => {
  expect(() => parsePdfPages(pages)).toThrow(/CSV or Excel/);
});
