import { cashKey } from "../accounts/book";
import { calendarDay } from "../accounts/identity";
import { cashMinor, cashUnit } from "./cashFlow";

const normalized = value => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// Empty strings mean missing evidence. Null indexes all values for that field,
// so an unknown account or reference can match without comparing every pair.
function compatible(value) {
  return value ? [value, ""] : [null];
}

export function possibleDuplicates(expenses, linked) {
  const groups = new Map();
  for (const row of expenses) {
    if (row.cashTreatment === "transfer" || !calendarDay(row.date) ||
      (row.month && row.month !== row.date.slice(0, 7))) continue;
    const amount = cashMinor(row);
    const name = normalized(row.name);
    if (!amount || !name) continue;
    const key = JSON.stringify([row.date, cashUnit(row), amount, name]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const flagged = new Set();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const counts = new Map();
    const candidates = group.map(row => {
      const id = linked?.get(cashKey("expenses", row.id))?.account;
      const nickname = normalized(row.statement?.account);
      const account = id ? "id:" + id : nickname ? "name:" + nickname : "";
      const reference = normalized(row.statement?.reference);
      for (const owner of [account, null]) {
        for (const ref of [reference, null]) {
          const key = JSON.stringify([owner, ref]);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      }
      return { row, account, reference };
    });
    for (const { row, account, reference } of candidates) {
      let matches = 0;
      for (const owner of compatible(account)) {
        for (const ref of compatible(reference)) {
          matches += counts.get(JSON.stringify([owner, ref])) || 0;
        }
      }
      if (matches > 1) flagged.add(row);
    }
  }
  return flagged;
}
