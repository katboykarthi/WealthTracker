import { csvRows, readImportFile } from "../../services/importFile";
import { parseStatementCsv } from "../../services/hdfcImportService";
import { parsePdfPages } from "./pdfTable";
import { detectReport, layout, normalizeReport } from "./reports";

test("semicolon statements preserve Indian grouping and quoted separators", () => {
  const body = 'Date;Narration;Amount\r\n01/02/2024;"Rent; February";-1,23,456.78';
  for (const prefix of ["", "\uFEFFsep=;\r\n", "Statement, Example Bank\n"]) {
    expect(parseStatementCsv(prefix + body)[0]).toMatchObject({ name: "Rent; February", minor: -12345678 });
  }
});

test("tab-separated exports use explicit TSV and inferred CSV delimiters", async () => {
  const text = async () => 'Txn Dt\tTransaction Particulars\tAmount\tTxn ID\n01/02/24\t"Desk\tlamp"\t-22.05\t001';
  for (const name of ["test.tsv", "test.csv"]) {
    const data = await readImportFile({ name, text });
    const info = detectReport(data.rows, true);
    const [entry] = normalizeReport(data, { ...info, ...layout(data.rows[0], info.report) });
    expect(entry).toMatchObject({ date: "2024-02-01", minor: -2205, reference: "001" });
  }
});

test("preserve comma CSV with multiline fields, tabs, semicolons and escaped quotes", () => {
  const rows = csvRows('Date,Details,Amount\n01/02/24,"A;B;\n""C""\tD",12.50');
  expect(rows[1]).toEqual(["01/02/24", 'A;B;\n"C"\tD', "12.50"]);
  expect(() => csvRows('Date;Notes;Amount\n1;"bad;10')).toThrow(/Unclosed/);
});

test("accept short PDF headings, aligned Dr/Cr columns and spaced page numbering", () => {
  const items = [
    ["Txn Dt", "Transaction Particulars", "Txn ID", "Dr Amt", "Cr Amt", "Closing Bal."],
    ["03/02/24", "Purchase", "A1", "10.75", "", "199.25"],
    ["04/02/24", "Refund", "A2", "", "4.10", "203.35"],
    ["Page 1 / 1"],
  ].flatMap((row, y) => row.flatMap((str, x) => str ? [{
    str, transform: [10, 0, 0, 10, x * 125, 200 - y * 25], width: str.length * 4,
  }] : []));
  expect(parsePdfPages([items]).map(row => row.minor)).toEqual([-1075, 410]);
});
