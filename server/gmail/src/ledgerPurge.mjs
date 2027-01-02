const LEDGER_GROUPS = ["incomes", "expenses", "assets", "liabilities", "snapshots"];

export function isGmailDerivedRecord(record) {
  if (!record || typeof record !== "object") return false;
  if (record.source === "gmail") return true;
  if (record.sourceMeta?.kind === "gmail_alert" || record.sourceMeta?.kind === "gmail_statement") return true;
  if (record.statement?.source === "gmail") return true;
  return false;
}

/**
 * Pure helper that removes every Gmail-derived record (including approved transactions)
 * and any accountBook events pointing to removed cash rows from a user tracker snapshot.
 * Returns { patch, removedCounts, totalRemoved }.
 */
export function purgeGmailFromTrackerDoc(doc) {
  if (!doc || typeof doc !== "object") {
    return { patch: {}, removedCounts: {}, totalRemoved: 0 };
  }
  const patch = {};
  const removedCounts = {};
  const removedCashKeys = new Set();
  let totalRemoved = 0;

  for (const group of LEDGER_GROUPS) {
    const list = doc[group];
    if (!Array.isArray(list)) continue;
    const kept = [];
    let removed = 0;
    for (const row of list) {
      if (isGmailDerivedRecord(row)) {
        removed += 1;
        if ((group === "incomes" || group === "expenses") && row.id !== undefined) {
          removedCashKeys.add(JSON.stringify([group, row.id]));
        }
      } else {
        kept.push(row);
      }
    }
    if (removed > 0) {
      patch[group] = kept;
      removedCounts[group] = removed;
      totalRemoved += removed;
    }
  }

  // Remove linked accountBook events that referenced purged Gmail cash rows, plus any
  // accountBook event tagged directly with source === "gmail".
  if (doc.accountBook && Array.isArray(doc.accountBook.events)) {
    const events = doc.accountBook.events;
    const removedEventIds = new Set();
    const firstPass = [];
    for (const event of events) {
      const cashRef = event?.group && event?.sourceId !== undefined
        ? JSON.stringify([event.group, event.sourceId])
        : null;
      if (isGmailDerivedRecord(event) || (cashRef && removedCashKeys.has(cashRef))) {
        if (event?.id !== undefined) removedEventIds.add(event.id);
      } else {
        firstPass.push(event);
      }
    }
    const keptEvents = firstPass.filter(event => !(event?.original !== undefined && removedEventIds.has(event.original)));
    const removedEvents = events.length - keptEvents.length;
    if (removedEvents > 0) {
      patch.accountBook = { ...doc.accountBook, events: keptEvents };
      removedCounts.accountBookEvents = removedEvents;
      totalRemoved += removedEvents;
    }
  }

  return { patch, removedCounts, totalRemoved };
}
