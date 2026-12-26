import { sanitizeInput } from "../../utils/security";
import { cashUnit } from "../money/cashFlow";

const months = "january february march april may june july august september october november december".split(" ");

function calendarDay(year, month, day) {
  if (year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCDate() !== day) return null;
  return check.toISOString().slice(0, 10);
}

function validTime(text, isoT, isIso) {
  const pattern = isoT
    ? /^(\d{2}):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?$/i
    : /^(\d{1,2}):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(?:\s*(am|pm|a\.m\.|p\.m\.))?(?:\s*(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d))?$/i;
  const match = text.match(pattern);
  if (!match) return false;
  const hour = +match[1];
  if (isoT) return hour <= 23;
  const meridiem = match[4];
  const zone = match[5];
  if (zone && (meridiem || (/^z$/i.test(zone) && !isIso))) return false;
  return meridiem ? hour >= 1 && hour <= 12 : hour <= 23;
}

// A statement reports a calendar day. Never interpret it as midnight in the device's zone.
export function statementDay(raw, date1904 = false, format = "dmy") {
  const text = String(raw ?? "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:(T|,\s*|\s+)(.+))?$/);
  if (iso) {
    if (iso[4] && !validTime(iso[5], iso[4] === "T", true)) return null;
    return calendarDay(+iso[1], +iso[2], +iso[3]);
  }
  const local = text.match(/^(\d{1,2})[ /-](\d{1,2}|[a-z]{3,9})[ /-](\d{2}|\d{4})(?:(?:,\s*|\s+)(.+))?$/i);
  if (local) {
    if (local[4] && !validTime(local[4], false, false)) return null;
    const token = local[2].toLowerCase();
    const numericMonth = Number(token);
    const month = numericMonth || months.findIndex(m => m === token || m.slice(0, 3) === token) + 1;
    const swap = format === "mdy" && numericMonth > 0;
    const year = +local[3] + (local[3].length === 2 ? 2000 : 0);
    return calendarDay(year, swap ? +local[1] : month, swap ? numericMonth : +local[1]);
  }
  if (/^\d{5}(\.\d+)?$/.test(text) && +text >= 20000 && +text < 80000) {
    const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
    return new Date(epoch + Math.floor(+text) * 86400000).toISOString().slice(0, 10);
  }
  return null;
}

function stripDirection(raw) {
  let text = String(raw ?? "").trim();
  let direction = "";
  const leading = text.match(/^(dr|cr)\.?\s+(.*)$/i);
  if (leading) {
    direction = leading[1].toLowerCase();
    text = leading[2].trim();
  }
  const trailing = text.match(/^(.*?)(?:\((dr|cr)\.?\)|(dr|cr)\.?)$/i);
  if (trailing) {
    if (direction) return { text, direction: "", invalid: true };
    direction = (trailing[2] || trailing[3]).toLowerCase();
    text = trailing[1].trim();
  }
  return { text, direction, invalid: false };
}

export function amountDirection(raw) {
  return stripDirection(raw).direction;
}

// Parse paise directly from decimal digits. Null is malformed and zero is an empty side.
export function statementAmount(raw) {
  const original = String(raw ?? "").trim();
  if (!original || original === "-") return 0;
  const { text: stripped, direction, invalid } = stripDirection(original);
  if (invalid) return null;
  const debit = direction === "dr";
  const credit = direction === "cr";
  let text = stripped;
  const negative = /^\(.*\)$/.test(text);
  if (negative) text = text.slice(1, -1).trim();
  text = text.replace(/^(?:rs\.?|inr|₹)\s*/i, "");
  const match = text.match(/^([+-]?)(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.(\d{1,2}))?$/);
  if (!match || (credit && (negative || match[1] === "-")) || (debit && match[1] === "+")) return null;
  const amount = Number(match[2].replace(/,/g, "") + (match[3] || "").padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount > 99999999999900) return null;
  if (amount === 0) return 0;
  return negative || debit || match[1] === "-" ? -amount : amount;
}

const normalize = value => String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
const identity = (account, date, minor, reference, name) => JSON.stringify([
  normalize(account), date, minor, reference ? "ref" : "name", normalize(reference || name),
]);

function legacyDate(value) {
  if (!value || typeof value !== "string") return null;
  if (!value.includes("T")) return statementDay(value);
  const local = new Date(value);
  return Number.isFinite(local.getTime()) ? calendarDay(local.getFullYear(), local.getMonth() + 1, local.getDate()) : null;
}

export function reviewStatement(rows, incomes, expenses, account, destination, links) {
  const counts = new Map();
  function count(map, key) {
    const n = (map.get(key) || 0) + 1;
    map.set(key, n);
    return n;
  }
  for (const [items, sign] of [[incomes, 1], [expenses, -1]]) {
    for (const item of items) {
      if (cashUnit(item) !== "INR") continue;
      const link = destination && links.get(JSON.stringify([sign === 1 ? "incomes" : "expenses", item.id]));
      if (link && link.account !== destination.id) continue;
      const minor = statementAmount(item.amount);
      const date = legacyDate(item.date);
      if (!minor || !date) continue;
      count(counts, identity(link ? account : item.statement?.account, date, sign * minor, item.statement?.reference, item.name));
    }
  }
  function consume(key) {
    const remaining = counts.get(key);
    if (!remaining) return false;
    counts.set(key, remaining - 1);
    return true;
  }
  const occur = new Map();
  return rows.map(row => {
    if (row.error) return row;
    const { date, minor, reference, name } = row;
    const key = identity(account, date, minor, reference, name);
    const occurrence = count(occur, key);
    const legacy = identity("", date, minor, "", name);
    const duplicate = consume(key) || consume(legacy) || (Boolean(reference) && occurrence > 1);
    return { ...row, occurrence, duplicate };
  });
}

export function statementBatch(selected, account, batchId, importedAt = new Date().toISOString()) {
  const incomeEntries = [];
  const expenseEntries = [];
  for (const row of selected) {
    if (row.error || !row.date || !row.minor || !Number.isSafeInteger(row.minor)) throw Error("Invalid selection");
    const { date, name, minor, reference, occurrence, line } = row;
    const entries = minor < 0 ? expenseEntries : incomeEntries;
    entries.push({
      id: batchId + "/" + line, date, month: date.slice(0, 7), name, currency: "INR",
      // The current Firestore document and its readers use rupees.
      amount: Math.abs(minor) / 100,
      statement: { account: sanitizeInput(account), reference, occurrence, batchId, importedAt },
    });
  }
  return { incomeEntries, expenseEntries };
}
