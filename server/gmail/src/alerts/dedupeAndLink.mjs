import { sha256Hex } from "../crypto.mjs";
import { legacyAmountToMinor } from "./money.mjs";

const norm = value => String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

function epochDay(isoDate) {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isFinite(ms) ? Math.floor(ms / 86_400_000) : null;
}

/**
 * Computes a deterministic exact-deduplication fingerprint from parsed alert fields.
 * Never includes raw email body or message ID so re-sent or rescanned identical alerts match.
 */
export function buildDedupeFingerprint(parsed) {
  return sha256Hex(JSON.stringify([
    parsed.accountIdKey,
    parsed.accountHint,
    parsed.currency,
    parsed.amountMinor,
    parsed.direction,
    parsed.date,
    norm(parsed.reference),
  ]));
}

function accountsCompatible(parsed, rowAccount) {
  const a = norm(parsed.accountHint);
  const b = norm(rowAccount);
  if (!a || !b) return false;
  const digitsA = a.replace(/\D/g, "");
  const digitsB = b.replace(/\D/g, "");
  if (digitsA.length >= 4 && digitsB.length >= 4) {
    return digitsA.slice(-4) === digitsB.slice(-4);
  }
  return a === b || b.includes(norm(parsed.accountLabel));
}

/**
 * Checks for likely duplicates against existing staged candidates AND approved ledger rows.
 * Never auto-merges: returns structured match reasons for user review.
 */
export function findPossibleDuplicates(parsed, { existingCandidates = [], trackerDoc = null } = {}) {
  const matches = [];
  const parsedDay = epochDay(parsed.date);
  const parsedRef = norm(parsed.reference);

  for (const cand of existingCandidates) {
    if (!cand || cand.dedupeFingerprint === parsed.dedupeFingerprint) continue;
    if (cand.status === "rejected") continue;
    if (cand.currency !== parsed.currency || cand.amountMinor !== parsed.amountMinor || cand.direction !== parsed.direction) continue;

    const reasons = ["amount"];
    const sameAccount = cand.accountIdKey === parsed.accountIdKey || accountsCompatible(parsed, cand.accountHint);
    if (sameAccount) reasons.push("account");

    const candDay = epochDay(cand.date);
    const dayDiff = parsedDay !== null && candDay !== null ? Math.abs(parsedDay - candDay) : null;
    if (dayDiff !== null && dayDiff <= 1) reasons.push(dayDiff === 0 ? "date" : "date_near");

    const sameRef = Boolean(parsedRef && norm(cand.reference) && parsedRef === norm(cand.reference));
    if (sameRef) reasons.push("reference");

    if (sameRef || (sameAccount && dayDiff !== null && dayDiff <= 1)) {
      matches.push({
        targetKind: "candidate",
        targetId: cand.id,
        label: cand.merchant || cand.accountLabel,
        date: cand.date,
        reasons,
      });
    }
  }

  const ledgerGroup = parsed.direction === "credit" ? "incomes" : "expenses";
  const rows = Array.isArray(trackerDoc?.[ledgerGroup]) ? trackerDoc[ledgerGroup] : [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const rowCurrency = String(row.currency || "INR").trim().toUpperCase();
    if (rowCurrency !== parsed.currency) continue;
    const rowMinor = Number.isSafeInteger(row.amountMinor)
      ? row.amountMinor
      : legacyAmountToMinor(row.amount, rowCurrency)?.amountMinor;
    if (rowMinor !== parsed.amountMinor) continue;

    const reasons = ["amount"];
    const rowAccount = row.sourceMeta?.accountHint || row.statement?.account || "";
    const sameAccount = accountsCompatible(parsed, rowAccount);
    if (sameAccount) reasons.push("account");

    const rowDay = row.date ? epochDay(String(row.date).slice(0, 10)) : null;
    const dayDiff = parsedDay !== null && rowDay !== null ? Math.abs(parsedDay - rowDay) : null;
    if (dayDiff !== null && dayDiff <= 1) reasons.push(dayDiff === 0 ? "date" : "date_near");

    const rowRef = norm(row.sourceMeta?.reference || row.statement?.reference || "");
    const sameRef = Boolean(parsedRef && rowRef && parsedRef === rowRef);
    if (sameRef) reasons.push("reference");

    if (sameRef || (sameAccount && dayDiff !== null && dayDiff <= 1) || (dayDiff === 0 && !rowAccount && !parsedRef)) {
      matches.push({
        targetKind: "ledger",
        targetId: String(row.id),
        label: row.displayName || row.name || "Existing entry",
        date: row.date || "",
        reasons,
      });
    }
  }

  return matches.slice(0, 5);
}

/**
 * Finds the original debit/expense that a refund or reversal alert corresponds to.
 * Supports full or partial refunds on the same account and currency on or after the original date.
 */
export function findRefundOriginals(parsed, { existingCandidates = [], trackerDoc = null } = {}) {
  if (parsed.treatment !== "refund" || parsed.direction !== "credit") return [];
  const matches = [];
  const refundDay = epochDay(parsed.date);
  const refundRef = norm(parsed.reference);
  const refundMerchant = norm(parsed.merchant).replace(/\b(refund|reversal|reversed)\b/g, "").trim();

  for (const cand of existingCandidates) {
    if (!cand || cand.direction !== "debit" || cand.currency !== parsed.currency) continue;
    if (cand.status === "rejected") continue;
    if (cand.amountMinor < parsed.amountMinor) continue;
    const origDay = epochDay(cand.date);
    if (refundDay !== null && origDay !== null && origDay > refundDay) continue;

    const sameAccount = cand.accountIdKey === parsed.accountIdKey || accountsCompatible(parsed, cand.accountHint);
    const sameRef = Boolean(refundRef && norm(cand.reference) && refundRef === norm(cand.reference));
    const merchantHint = norm(cand.merchant);
    const merchantOverlap = Boolean(refundMerchant && merchantHint && (merchantHint.includes(refundMerchant) || refundMerchant.includes(merchantHint)));

    if (sameRef || (sameAccount && (cand.amountMinor === parsed.amountMinor || merchantOverlap))) {
      matches.push({
        targetKind: "candidate",
        targetId: cand.id,
        label: cand.merchant,
        date: cand.date,
        amountMinor: cand.amountMinor,
        exactAmount: cand.amountMinor === parsed.amountMinor,
        sameRef,
      });
    }
  }

  const expenses = Array.isArray(trackerDoc?.expenses) ? trackerDoc.expenses : [];
  for (const row of expenses) {
    if (!row || row.cashTreatment === "transfer") continue;
    const rowCurrency = String(row.currency || "INR").trim().toUpperCase();
    if (rowCurrency !== parsed.currency) continue;
    const rowMinor = Number.isSafeInteger(row.amountMinor)
      ? row.amountMinor
      : legacyAmountToMinor(row.amount, rowCurrency)?.amountMinor;
    if (!rowMinor || rowMinor < parsed.amountMinor) continue;
    const origDay = row.date ? epochDay(String(row.date).slice(0, 10)) : null;
    if (refundDay !== null && origDay !== null && origDay > refundDay) continue;

    const rowAccount = row.sourceMeta?.accountHint || row.statement?.account || "";
    const sameAccount = accountsCompatible(parsed, rowAccount);
    const sameRef = Boolean(refundRef && norm(row.sourceMeta?.reference || row.statement?.reference) === refundRef);
    const merchantHint = norm(row.name);
    const merchantOverlap = Boolean(refundMerchant && merchantHint && (merchantHint.includes(refundMerchant) || refundMerchant.includes(merchantHint)));

    if (sameRef || (sameAccount && (rowMinor === parsed.amountMinor || merchantOverlap))) {
      matches.push({
        targetKind: "ledger",
        targetId: String(row.id),
        label: row.displayName || row.name,
        date: row.date || "",
        amountMinor: rowMinor,
        exactAmount: rowMinor === parsed.amountMinor,
        sameRef,
      });
    }
  }

  return matches
    .sort((a, b) => Number(b.sameRef) - Number(a.sameRef) || Number(b.exactAmount) - Number(a.exactAmount) || String(b.date).localeCompare(String(a.date)))
    .slice(0, 5);
}
