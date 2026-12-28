export const frequencies = new Map([
  [1, "Monthly"], [2, "Every two months"], [3, "Quarterly"], [6, "Every six months"], [12, "Yearly"],
]);

function monthNumber(month) {
  const [year, number] = month.slice(0, 7).split("-").map(Number);
  return year * 12 + number - 1;
}

export function scheduledMonth(row, month) {
  const elapsed = monthNumber(month) - monthNumber(row.date);
  return elapsed >= 0 && elapsed % (row.intervalMonths ?? 1) === 0;
}

export function firstMissed(row, posted, skips, today) {
  const skipped = new Set(skips.filter(item => item.templateId === row.id).map(item => item.month));
  const interval = row.intervalMonths ?? 1;
  if (!frequencies.has(interval)) return null;
  for (let n = monthNumber(row.date); n < monthNumber(today); n += interval) {
    const month = Math.floor(n / 12) + "-" + String(n % 12 + 1).padStart(2, "0");
    if (!posted.has(row.id + month) && !skipped.has(month)) return month;
  }
  return null;
}
