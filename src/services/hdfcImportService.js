import { reportedBalance } from "../features/imports/runningBalances";
import { csvRows, readImportFile } from "./importFile";
import { sanitizeInput } from "../utils/security";
import { amountDirection, statementAmount, statementDay } from "../features/imports/statement";

const clean = value => String(value ?? "").trim();
const header = value => clean(value).toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
const rupees = value => /^(?:in )?(?:rs|inr|₹|rupees?)$/.test(header(value));

const columnName = cell => header(cell)
  .replace(/^withdrawal(?:s| \(dr\))$/, "withdrawal")
  .replace(/^deposit(?:s| \(cr\))$/, "deposit");

function columns(row) {
  const names = row.map(columnName);
  const find = pattern => names.findIndex(cell => pattern.test(cell));
  const date = find(/^(?:(?:transaction|txn|posting|trans) )?(?:date|dt)(?:(?:\s*(?:&|\/)\s*|\s+and\s+|\s+)?time)?$/);
  return {
    date: date >= 0 ? date : find(/^value (?:dt|date)(?:(?:\s*(?:&|\/)\s*|\s+and\s+|\s+)?time)?$/),
    name: find(/narration|description|particular|remarks|details/),
    debit: find(/^(withdrawal|debit|dr)(?:\s+(?:amount|amt))?(?:\s*\(.*\))?$/),
    credit: find(/^(deposit|credit|cr)(?:\s+(?:amount|amt))?(?:\s*\(.*\))?$/),
    amount: find(/^(?:transaction |txn )?(?:amount|amt)(?:\s*\(.*\))?$/),
    balances: names.flatMap((name, index) =>
      /^(?:(?:running|closing|ledger|account) )?bal(?:ance)?(?:\s*\(.*\)| inr| rs)?$/.test(name) ? [index] : []),
    currencies: names.flatMap((name, index) =>
      /^(?:transaction |account |txn )?(?:currency(?: code)?|ccy)$/.test(name) ? [index] : []),
    direction: find(/^(?:dr[ /-]*cr|cr[ /-]*dr|debit[ /-]*credit|credit[ /-]*debit|dr[ /-]*cr indicator|debit[ /-]*credit indicator|type|transaction type|direction)$/),
    reference: find(/ref(?:erence)?\s*(?:no|number|id)|^reference$|cheque|^utr(?: no)?$/),
  };
}

function signedAmount(row, col) {
  if (col.debit >= 0 || col.credit >= 0) {
    const out = statementAmount(row[col.debit]);
    const incoming = statementAmount(row[col.credit]);
    if (out === null || incoming === null || (incoming && out) || incoming < 0 ||
        amountDirection(row[col.debit]) === "cr" || amountDirection(row[col.credit]) === "dr") return null;
    return incoming || -Math.abs(out);
  }
  const value = statementAmount(row[col.amount]);
  const direction = header(row[col.direction]);
  // A signed amount is sufficient only when the file has no direction column.
  if (!value || col.direction < 0) return value;
  if (!direction) return null;
  if (/^(?:dr|d|debit|withdrawal)$/.test(direction)) {
    if (amountDirection(row[col.amount]) === "cr") return null;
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
  const unsupportedUnit = [col.debit, col.credit, col.amount].some(column => {
    const suffix = columnName(rows[index][column]).match(/\((.+)\)$/);
    return suffix && !rupees(suffix[1]);
  });
  const entries = [];
  const boundaries = {};
  const [balance] = col.balances;
  const unit = header(rows[index][balance]).match(/\((.+)\)$/);
  const validColumn = col.balances.length === 1 && (!unit || rupees(unit[1]));
  for (let i = index + 1; i < rows.length; i++) {
    const row = rows[i];
    const narration = clean(row[col.name]);
    const rawDate = clean(row[col.date]);
    if (!row.some(cell => clean(cell))) continue;
    const foreign = unsupportedUnit || col.currencies.some(column => clean(row[column]) && !rupees(row[column]));
    const balanceMinor = validColumn && !foreign ? reportedBalance(row[balance]) : null;
    if (col.balances.length && !rawDate && /^(?:opening balance|closing balance|balance brought forward|brought forward|carried forward|b\/f|c\/f)\s*:?$/i.test(narration)) {
      const key = /^(?:closing|carried|c\/f)/i.test(narration) ? "closingMinor" : "openingMinor";
      boundaries[key] = Object.hasOwn(boundaries, key) ? null : balanceMinor;
      continue;
    }
    if (!rawDate && /^(?:total|opening balance|closing balance|statement summary|balance brought forward|brought forward|carried forward|b\/f|c\/f)\b/i.test(narration)) continue;
    const date = statementDay(rawDate, date1904);
    const minor = foreign ? null : signedAmount(row, col);
    if (!rawDate && !narration && minor === 0) continue;
    const name = sanitizeInput(narration);
    const reference = sanitizeInput(row[col.reference]);
    let error = "";
    if (row.slice(rows[index].length).some(clean)) error = "Unexpected columns";
    else if (foreign) error = "Only INR values are supported";
    else if (!date) error = "Missing or invalid date";
    else if (!minor) error = "Check amount and direction";
    else if (!name) error = "Missing description";
    entries.push({ line: i + 1, name, date, minor, reference, error,
      ...(col.balances.length ? { balanceMinor } : {}) });
  }
  if (entries.length) Object.assign(entries[0], boundaries);
  return entries;
}

export function parseStatementCsv(text) {
  return parseStatementRows(csvRows(text));
}

export async function parseHdfcStatementFile(file) {
  const { rows, date1904 } = await readImportFile(file);
  return parseStatementRows(rows, date1904);
}
