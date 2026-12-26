export function firstMissed(row, posted, skips, today) {
  const skipped = new Set(skips.filter(item => item.templateId === row.id).map(item => item.month));
  let month = row.date.slice(0, 7);
  while (month < today.slice(0, 7)) {
    if (!posted.has(row.id + month) && !skipped.has(month)) return month;
    const [year, number] = month.split("-").map(Number);
    month = number === 12 ? (year + 1) + "-01" : year + "-" + String(number + 1).padStart(2, "0");
  }
  return null;
}
