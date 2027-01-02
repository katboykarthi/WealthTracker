export function addTerm(terms, query) {
  const text = query.trim();
  if (!text || terms.some(term => term.toLowerCase() === text.toLowerCase())) return terms;
  return [...terms, text];
}

// Each term must occur within a current record field. Never search recovery
// snapshots or other nested data that belongs to an earlier version.
export function matchingRecords(records, terms, checks, getSearchText) {
  const needles = terms.map(term => term.trim().toLowerCase()).filter(Boolean);
  return records.filter(row => {
    if (!checks.every(check => check(row))) return false;
    if (!needles.length) return true;
    const fields = [row.name, row.displayName, row.notes, row.label, row.date, row.month,
      row.statement?.account, row.statement?.reference,
      row.holdingImport?.account, row.symbol, row.isin,
      getSearchText ? getSearchText(row) : ""].map(value => String(value ?? "").toLowerCase());
    return needles.every(text => fields.some(field => field.includes(text)));
  });
}
