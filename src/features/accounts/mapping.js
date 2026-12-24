import { equal } from "../../services/database/equal";
import { parsePaise } from "../../utils/amounts";
import { calendarDay, ledgerId, transferId } from "./identity";
import { reconcileAccounts } from "./reconcile";
import { validateTransfer } from "./transfers";

// A review binds an explicit decision to the original record. Never resolve
// an ambiguous key by position, account nickname or the transaction amount.
export function sourceKey(group, row) {
  const id = row?.id;
  if (!(typeof id === "string" && id.trim()) && !Number.isSafeInteger(id)) return null;
  const unit = typeof row.currency === "string" && row.currency.trim() ? row.currency.trim().toUpperCase() : "INR";
  return JSON.stringify([group, unit, id]);
}

function groupByKey(items) {
  const index = new Map();
  for (const item of items) {
    const key = sourceKey(item.group, item.row);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(item);
  }
  return index;
}

export function reviewAccountMapping(profile, accounts, decisions) {
  const sources = [];
  for (const group of ["incomes", "expenses"]) {
    if (!Array.isArray(profile[group])) throw Error("Expected hydrated cash records");
    for (const row of profile[group]) sources.push({ group, row });
  }
  const records = groupByKey(sources);
  const choices = groupByKey(decisions);
  const accountsById = new Map();
  for (const account of accounts) {
    if (!ledgerId(account.id) || accountsById.has(account.id)) throw Error("Invalid account identity");
    accountsById.set(account.id, account);
  }

  const issues = [];
  const entries = [];
  function mapRecord(source) {
    const { group, row } = source;
    const id = sourceKey(group, row);
    if (id === null) return "missing-id";
    if (records.get(id).length !== 1) return "duplicate-id";
    const matches = choices.get(id) ?? [];
    if (matches.length !== 1) return matches.length ? "multiple-decisions" : "unmapped";
    const decision = matches[0];
    if (!equal(decision.row, row)) return "source-changed";
    const account = accountsById.get(decision.accountId);
    if (!account) return "unknown-account";
    if (account.currency !== "INR" || account.scale !== 2 || typeof row.currency !== "string" ||
        row.currency.trim().toUpperCase() !== "INR") return "unsupported-unit";
    if (!calendarDay(row.date) || row.date < account.from || row.date > account.through ||
        (row.month !== undefined && row.month !== row.date.slice(0, 7))) return "check-date";
    const amount = typeof row.amount === "number" || typeof row.amount === "string" ? parsePaise(row.amount) : null;
    if (!amount) return "check-amount";
    const credit = group === "incomes";
    const kind = row.cashTreatment ?? (credit ? "income" : "expense");
    if (kind === "transfer") {
      if (!transferId(decision.transferId)) return "missing-pair";
    } else if (decision.transferId !== undefined || (credit ? !["income", "refund"].includes(kind) : kind !== "expense")) {
      return "check-treatment";
    }
    entries.push({ accountId: account.id, id, date: row.date, currency: "INR", scale: 2,
      kind, amountMinor: credit ? amount : -amount, ...(kind === "transfer" && { transferId: decision.transferId }) });
    return null;
  }

  for (const source of sources) {
    const reason = mapRecord(source);
    if (reason) issues.push({ ...source, reason });
  }
  for (const decision of decisions) {
    const key = sourceKey(decision.group, decision.row);
    if (key === null || !records.has(key)) issues.push({ ...decision, reason: "source-missing" });
  }
  const report = reconcileAccounts(accounts, entries);
  const unsupportedAccounts = accounts.filter(a => a.currency !== "INR" || a.scale !== 2).map(a => a.id);
  const ready = !unsupportedAccounts.length && !issues.length && report.reconciled;
  return { entries, issues, unsupportedAccounts, report, ready };
}

// Form one request from an explicitly paired, reconciled review. This does
// not import other rows or persist the source-to-account decisions.
export function transferFromReview(plan, id, revisions) {
  if (!plan.ready || !transferId(id)) throw Error("Unresolved account review");
  const pair = plan.entries.filter(entry => entry.transferId === id);
  return transferFromPair(pair, id, revisions);
}

export function transferFromPair(pair, id, revisions) {
  const debit = pair.find(entry => entry.amountMinor < 0);
  const credit = pair.find(entry => entry.amountMinor > 0);
  if (pair.length !== 2 || !debit || !credit || debit.amountMinor !== -credit.amountMinor ||
      pair.some(entry => entry.transferId !== id || entry.kind !== "transfer" ||
        entry.currency !== debit.currency || entry.scale !== debit.scale)) {
    throw Error("Missing or unbalanced transfer pair");
  }
  const transfer = { from: debit.accountId, to: credit.accountId, currency: debit.currency, scale: debit.scale,
    amountMinor: credit.amountMinor, debitDate: debit.date, creditDate: credit.date,
    fromRevision: revisions.get(debit.accountId), toRevision: revisions.get(credit.accountId), reversalOf: null };
  validateTransfer(id, transfer);
  return transfer;
}
