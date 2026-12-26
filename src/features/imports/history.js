// Derive history from surviving records. This works across sign-ins and counts
// edited rows without a second audit collection or stored source filenames.
export function importHistory(incomes, expenses, assets) {
  const batches = new Map();
  function include(meta, kind) {
    if (!meta?.batchId) return;
    const key = kind + "/" + meta.batchId;
    if (!batches.has(key)) batches.set(key, {
      id: meta.batchId, kind, account: meta.account, importedAt: meta.importedAt || "", count: 0,
    });
    batches.get(key).count++;
    if (kind === "holdings" && meta.undo?.version === 1) batches.get(key).hasRecovery = true;
  }
  for (const row of incomes) include(row.statement, "statement");
  for (const row of expenses) include(row.statement, "statement");
  for (const row of assets) {
    include(row.holdingImport, "holdings");
    if (Array.isArray(row.trades)) for (const trade of row.trades) include(trade?.broker, "trades");
  }
  return [...batches.values()].sort((a, b) => b.importedAt.localeCompare(a.importedAt));
}

export function invalidNickname(name) {
  return !name || name.length > 40 || /[<>"']|javascript:|\d{6}/i.test(name);
}
