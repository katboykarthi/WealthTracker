import { read, utils } from "xlsx";
import { statementCsv } from "./statementCsv";

test("spreadsheet rows retain decimal balances, quoted text and safe descriptions", () => {
  const csv = statementCsv({
    month: "2024-04", account: 'Daily, "home"', currency: "INR", scale: 2,
    openingMinor: 100, closingMinor: -115,
    transactions: [{ date: "2024-04-01", kind: "link", description: "=1+2", amountMinor: -215, balanceMinor: -115 }],
  });
  const book = read(csv.slice(1), { type: "string" });
  const sheet = book.Sheets[book.SheetNames[0]];
  const rows = utils.sheet_to_json(sheet, { header: 1, defval: "" });
  expect(rows[1][8]).toBe(1);
  expect(rows[2][1]).toBe('Daily, "home"');
  expect(rows[2].slice(5)).toEqual(["'=1+2", 2.15, "", -1.15]);
  expect(sheet.F3.f).toBeUndefined();
  expect(rows[3][8]).toBe(-1.15);
});
