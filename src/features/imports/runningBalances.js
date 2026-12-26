import { statementAmount } from "./statement";

export function reportedBalance(raw) {
  const value = String(raw ?? "").trim();
  return value && value !== "-" ? statementAmount(value) : null;
}

// Compare the file in its original order. Sorting by date can reorder same-day entries.
export function runningBalances(rows) {
  if (!rows.length || !Object.hasOwn(rows[0], "balanceMinor")) return null;
  const { openingMinor, closingMinor } = rows[0];
  const incomplete = reason => ({ state: "incomplete", reason });
  const invalid = rows.find(row => row.error || !row.date || !Number.isSafeInteger(row.minor) ||
    !Number.isSafeInteger(row.balanceMinor));
  if (invalid) return incomplete("Check the transaction and balance on row " + invalid.line + ".");
  if (openingMinor === null || closingMinor === null) return incomplete("Check the opening and closing balance labels.");
  function compare(ordered) {
    let previous = openingMinor;
    let checked = 0;
    const differences = [];
    for (const row of ordered) {
      if (previous !== undefined) {
        const expected = previous + row.minor;
        if (expected !== row.balanceMinor) differences.push({ line: row.line, expected, actual: row.balanceMinor });
        checked++;
      }
      previous = row.balanceMinor;
    }
    if (closingMinor !== undefined && previous !== closingMinor) {
      differences.push({ line: "closing", expected: previous, actual: closingMinor });
    }
    return { differences, checked, openingMinor, closingMinor: closingMinor ?? previous };
  }
  const ascending = rows.every((row, i) => !i || rows[i - 1].date <= row.date);
  const descending = rows.every((row, i) => !i || rows[i - 1].date >= row.date);
  if (!ascending && !descending) return incomplete("Dates change direction. Check the original order.");
  const forward = ascending ? compare(rows) : null;
  const backward = descending && rows.length > 1 ? compare([...rows].reverse()) : null;
  if (forward && backward && Boolean(forward.differences.length) === Boolean(backward.differences.length)) {
    return incomplete("Same-day transactions have no clear balance order. Check the statement manually.");
  }
  const result = backward && !backward.differences.length ? backward : forward || backward;
  if (!result.checked && !result.differences.length) return incomplete("One row without an opening balance cannot be verified.");
  return { ...result, state: result.differences.length ? "mismatch" : "match", newestFirst: result === backward };
}
