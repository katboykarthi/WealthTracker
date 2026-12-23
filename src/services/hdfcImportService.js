import { sanitizeInput } from "../utils/security";
import { statementAmount, statementDay } from "../features/imports/statement";

const clean = value => String(value ?? "").trim();
const header = value => clean(value).toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");

function columns(row) {
  const names = row.map(header);
  const find = pattern => names.findIndex(cell => pattern.test(cell));
  const date = find(/^(?:transaction |txn |posting |trans )?date$/);
  return {
    date: date >= 0 ? date : find(/^value (?:dt|date)$/),
    name: find(/narration|description|particular|remarks|details/),
    debit: find(/^(withdrawal|debit|dr)(?:\s+(?:amount|amt))?(?:\s*\(.*\))?$/),
    credit: find(/^(deposit|credit|cr)(?:\s+(?:amount|amt))?(?:\s*\(.*\))?$/),
    amount: find(/^(?:transaction |txn )?(?:amount|amt)(?:\s*\(.*\))?$/),
    direction: find(/^(?:dr[ /-]*cr|cr[ /-]*dr|debit[ /-]*credit|type|transaction type)$/),
    reference: find(/ref(?:erence)?\s*(?:no|number|id)|^reference$|cheque|^utr$/),
  };
}

function signedAmount(row, col) {
  if (col.debit >= 0 || col.credit >= 0) {
    const out = statementAmount(row[col.debit]);
    const incoming = statementAmount(row[col.credit]);
    if (out === null || incoming === null || (incoming && out) || incoming < 0 || /cr$/i.test(clean(row[col.debit]))) return null;
    return incoming || -Math.abs(out);
  }
  const value = statementAmount(row[col.amount]);
  const direction = header(row[col.direction]);
  if (!value || !direction) return value;
  if (/^(?:dr|d|debit|withdrawal)$/.test(direction)) {
    if (/cr$/i.test(clean(row[col.amount]))) return null;
    return -Math.abs(value);
  }
  if (/^(?:cr|c|credit|deposit)$/.test(direction)) return value > 0 ? value : null;
  return null;
}

export function parseStatementRows(rows, date1904 = false) {
  const index = rows.slice(0, 25).findIndex(row => {
    const c = columns(row);
    return c.date >= 0 && c.name >= 0 && Math.max(c.amount, c.debit, c.credit) >= 0;
  });
  if (index < 0) throw Error("No HDFC header");
  const col = columns(rows[index]);
  const entries = [];
  for (let i = index + 1; i < rows.length; i++) {
    const row = rows[i];
    const narration = clean(row[col.name]);
    const rawDate = clean(row[col.date]);
    if (!row.some(cell => clean(cell))) continue;
    if (!rawDate && /^(?:total|opening balance|closing balance|statement summary|balance brought forward|brought forward|carried forward|b\/f|c\/f)\b/i.test(narration)) continue;
    const date = statementDay(rawDate, date1904);
    const minor = signedAmount(row, col);
    if (!rawDate && !narration && minor === 0) continue;
    const name = sanitizeInput(narration);
    const reference = sanitizeInput(row[col.reference]);
    let error = "";
    if (row.slice(rows[index].length).some(clean)) error = "Unexpected columns";
    else if (!date) error = "Missing or invalid date";
    else if (!minor) error = "Check amount and direction";
    else if (!name) error = "Missing description";
    entries.push({ line: i + 1, name, date, minor, reference, error });
  }
  return entries;
}

export function parseStatementCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n")) {
      row.push(cell);
      cell = "";
      if (char === "\n") { rows.push(row); row = []; }
    } else cell += char;
  }
  if (quoted) throw Error("Unclosed CSV field");
  return parseStatementRows(rows);
}

export async function parseHdfcStatementFile(file) {
  if (file.size > 10 * 1024 * 1024) throw Error("File too large");
  if (/\.csv$/i.test(file.name)) return parseStatementCsv(await file.text());
  if (!/\.xlsx?$/i.test(file.name)) throw Error("Unknown format");
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheets: 0 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true });
  return parseStatementRows(rows, Boolean(workbook.Workbook?.WBProps?.date1904));
}
