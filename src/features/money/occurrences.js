const weekMs = 7 * 86400000;

export function weeklyDates(start, month) {
  const anchor = Date.parse(start);
  const first = Date.parse(month + "-01");
  const dates = [];
  const offset = Math.max(0, Math.ceil((first - anchor) / weekMs));
  for (let n = offset; n < offset + 5; n++) {
    const date = new Date(anchor + n * weekMs).toISOString().slice(0, 10);
    if (!date.startsWith(month + "-")) break;
    dates.push(date);
  }
  return dates;
}

export const weekKey = (id, date) => id + ":" + date;
export const repeatId = event => event.weekly ? "weekly-" + event.template + "-" + event.date
  : "repeat-" + event.template + "-" + event.date.slice(0, 7);

export const frequencies = new Map([
  [1, "Monthly"], [2, "Every two months"], [3, "Quarterly"], [6, "Every six months"], [12, "Yearly"],
]);

function monthNumber(month) {
  const [year, number] = month.slice(0, 7).split("-").map(Number);
  return year * 12 + number - 1;
}

export function scheduledMonth(row, month) {
  if (row.weekly) return false;
  const elapsed = monthNumber(month) - monthNumber(row.date);
  return elapsed >= 0 && elapsed % (row.intervalMonths ?? 1) === 0;
}

export function firstMissed(row, posted, skips, today, skippedWeeks) {
  if (row.weekly) {
    for (let time = Date.parse(row.date); time < Date.parse(today.slice(0, 7) + "-01"); time += weekMs) {
      const date = new Date(time).toISOString().slice(0, 10);
      const key = weekKey(row.id, date);
      if (!posted.has(key) && !skippedWeeks.has(key)) return date.slice(0, 7);
    }
    return null;
  }
  const skipped = new Set(skips.filter(item => item.templateId === row.id).map(item => item.month));
  const interval = row.intervalMonths ?? 1;
  if (!frequencies.has(interval)) return null;
  for (let n = monthNumber(row.date); n < monthNumber(today); n += interval) {
    const month = Math.floor(n / 12) + "-" + String(n % 12 + 1).padStart(2, "0");
    if (!posted.has(row.id + month) && !skipped.has(month)) return month;
  }
  return null;
}
