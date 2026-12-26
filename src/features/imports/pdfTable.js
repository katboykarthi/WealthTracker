import { parseStatementRows } from "../../services/hdfcImportService";
import { statementAmount, statementDay } from "./statement";

const fields = {
  date: /^(?:(?:transaction|txn|posting|trans) )?(?:date|dt)(?: (?:and )?time)?$/,
  name: /^(?:narration|description|particulars|transaction particulars|transaction details|details|remarks)$/,
  reference: /^(?:chq ref no|ref no(?: cheque no)?|txn id|transaction id|reference(?: no)?|utr|cheque no)$/,
  valueDate: /^value (?:dt|date)$/,
  debit: /^(?:debit|withdrawal|dr)(?: amt| amount)?$/,
  credit: /^(?:credit|deposit|cr)(?: amt| amount)?$/,
  amount: /^(?:(?:txn|transaction) )?amount$/,
  direction: /^(?:dr cr|cr dr|debit credit|credit debit)(?: indicator)?$/,
  balance: /^(?:(?:running|closing|available) )?(?:balance|bal)$/,
  currency: /^(?:currency|ccy)$/,
};

function requireTable(condition, message = "Cannot reliably separate this PDF table.") {
  if (!condition) throw Object.assign(Error(message + " Use a CSV or Excel export."), { code: "pdf-statement" });
}

function groupLines(items) {
  const tokens = items.filter(item => item.str?.trim()).map(item => {
    const [, b, c, , x, y] = item.transform;
    requireTable(Math.abs(b) < 0.01 && Math.abs(c) < 0.01 && item.width > 0 && item.dir !== "rtl");
    return { x, y, end: x + item.width, text: item.str.trim() };
  });
  requireTable(tokens.length, "No selectable text on a page. Scanned statements need OCR.");
  const lines = [];
  for (const token of tokens.sort((a, b) => b.y - a.y)) {
    const last = lines.at(-1);
    if (!last || last[0].y - token.y > 2) lines.push([token]);
    else last.push(token);
  }
  return lines.map(line => line.sort((a, b) => a.x - b.x));
}

function header(line) {
  const keys = line.map(({ text }) => {
    const label = text.toLowerCase().replace(/[^a-z]+/g, " ").trim().replace(/ (?:inr|rs)$/, "");
    return Object.keys(fields).find(key => fields[key].test(label));
  });
  if (keys.includes(undefined) || keys.length !== new Set(keys).size || keys[0] !== "date" || !keys.includes("name")) return null;
  if (keys.includes("amount") ? keys.includes("debit") || keys.includes("credit")
    : !keys.includes("debit") || !keys.includes("credit") || keys.includes("direction")) return null;
  return keys;
}

function extract(line, headings, keys) {
  const cells = {};
  for (const token of line) {
    const center = (token.x + token.end) / 2;
    const next = headings.findIndex((h, i) => i && center < (headings[i - 1].end + h.x) / 2);
    const i = next < 0 ? keys.length - 1 : next - 1;
    const key = keys[i];
    if (key !== "name") {
      // Reject numbers straddling adjacent columns instead of inferring their sign.
      requireTable(token.x <= headings[i].end + 3 && token.end >= headings[i].x - 3);
      requireTable(!cells[key] && (!i || token.x > headings[i - 1].end) &&
        (!headings[i + 1] || token.end < headings[i + 1].x));
    }
    cells[key] = cells[key] ? cells[key] + " " + token.text : token.text;
  }
  requireTable(statementDay(cells.date) && cells.name && (!keys.includes("direction") || cells.direction));
  if (keys.includes("currency")) requireTable(/^INR$/i.test(cells.currency), "Only INR statements are supported.");
  if (keys.includes("balance")) {
    requireTable(cells.balance && cells.balance !== "-" && statementAmount(cells.balance) !== null);
  }
  return cells;
}

const titles = { date: "Date", name: "Narration", reference: "Ref No", valueDate: "Value Date",
  debit: "Debit", credit: "Credit", amount: "Amount", direction: "Dr/Cr", balance: "Balance", currency: "Currency" };

export function parsePdfPages(pages) {
  let columns;
  const records = [];
  for (const [page, items] of pages.entries()) {
    let headings;
    const before = records.length;
    for (const line of groupLines(items)) {
      const raw = line.map(token => token.text).join(" ");
      requireTable(!/\b(?:USD|EUR|GBP|AED|JPY|AUD|CAD|SGD)\b|[$€£]/i.test(raw), "Only INR statements are supported.");
      const keys = header(line);
      if (keys) {
        requireTable(!columns || columns.join() === keys.join(), "Column layout changed between pages.");
        columns = keys;
        headings = line;
        continue;
      }
      if (!headings) {
        requireTable(!statementDay(line[0].text), "Missing headings above a transaction.");
        continue;
      }
      if (/^page \d+(?:(?: of |\s*\/\s*)\d+)?$/i.test(raw)) continue;
      if (/^(?:opening balance|closing balance|total)\b/i.test(raw) && line.length <= 4 &&
        line.slice(1).every(token => statementAmount(token.text) !== null)) continue;
      requireTable(records.length < 2000, "The PDF exceeds 2,000 entries.");
      records.push({ page: page + 1, cells: extract(line, headings, columns) });
    }
    requireTable(headings && records.length > before, "Each page needs a transaction table with headings.");
  }
  requireTable(columns && records.length);
  const table = [columns.map(key => titles[key]), ...records.map(({ cells }) => columns.map(key => cells[key] || ""))];
  const rows = parseStatementRows(table);
  requireTable(rows.length === records.length && rows.every(row => !row.error), "Check the dates, descriptions and INR amounts.");
  if (columns.includes("balance")) {
    const balances = records.map(({ cells }) => statementAmount(cells.balance));
    const forward = rows.every((row, i) => !i ||
      (row.date >= rows[i - 1].date && balances[i] - balances[i - 1] === row.minor));
    const reverse = rows.every((row, i) => !i ||
      (row.date <= rows[i - 1].date && balances[i - 1] - balances[i] === rows[i - 1].minor));
    requireTable(forward || reverse, "The PDF running balances disagree with the transactions.");
  }
  return rows.map((row, index) => ({ ...row, page: records[index].page, line: index + 1 }));
}
