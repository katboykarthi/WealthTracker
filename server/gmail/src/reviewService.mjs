import { MailSourceError } from "./mailSource/interface.mjs";
import { minorToDecimalString, parseMoneyToMinor } from "./alerts/money.mjs";
import { parseAlertDate, sanitizeMerchant } from "./alerts/text.mjs";

const ALLOWED_TREATMENTS = new Set(["standard", "transfer", "refund"]);

/**
 * Server-side review actions for Gmail candidates.
 * Enforces: nothing enters the ledger until explicitly approved, integer minor units only,
 * source === "gmail" tagging on every approved ledger row, and no raw email content.
 */
export function createReviewService({ store, logger, now = () => new Date() }) {
  async function listCandidates({ uid }) {
    const [candidates, trackerDoc] = await Promise.all([
      store.listCandidates(uid),
      store.getTrackerDoc(uid),
    ]);
    const categories = Array.isArray(trackerDoc?.moneyPlan?.categories)
      ? trackerDoc.moneyPlan.categories
        .filter(c => c && !c.archived)
        .map(c => ({ id: c.id, name: c.name, kind: c.kind }))
      : [];
    return { candidates, categories };
  }

  async function approveCandidate({ uid, candidateId, edits = {} }) {
    if (!candidateId || typeof candidateId !== "string") {
      throw new MailSourceError("invalid_candidate", "Candidate ID is required.");
    }
    const candidate = await store.getCandidate(uid, candidateId);
    if (!candidate) {
      throw new MailSourceError("not_found", "Candidate not found.");
    }
    if (candidate.status !== "pending") {
      throw new MailSourceError("already_reviewed", "Candidate has already been reviewed.");
    }

    const merchant = edits.merchant !== undefined ? sanitizeMerchant(edits.merchant) : candidate.merchant;
    if (!merchant) {
      throw new MailSourceError("invalid_candidate", "Merchant description is required.");
    }

    let amountMinor = candidate.amountMinor;
    let currency = candidate.currency;
    let scale = candidate.scale ?? 2;
    if (edits.amount !== undefined && edits.amount !== "") {
      const parsedMoney = parseMoneyToMinor(edits.amount, edits.currency || currency);
      if (!parsedMoney) {
        throw new MailSourceError("invalid_candidate", "Enter a valid positive amount matching currency precision.");
      }
      amountMinor = parsedMoney.amountMinor;
      currency = parsedMoney.currency;
      scale = parsedMoney.scale;
    } else if (edits.amountMinor !== undefined) {
      if (!Number.isSafeInteger(edits.amountMinor) || edits.amountMinor <= 0) {
        throw new MailSourceError("invalid_candidate", "amountMinor must be a positive safe integer.");
      }
      amountMinor = edits.amountMinor;
    }

    const date = edits.date !== undefined ? parseAlertDate(edits.date) : candidate.date;
    if (!date) {
      throw new MailSourceError("invalid_candidate", "Enter a valid YYYY-MM-DD date.");
    }

    const treatment = edits.treatment !== undefined ? String(edits.treatment) : candidate.treatment;
    if (!ALLOWED_TREATMENTS.has(treatment)) {
      throw new MailSourceError("invalid_candidate", "Invalid report treatment.");
    }
    if (treatment === "refund" && candidate.direction !== "credit") {
      throw new MailSourceError("invalid_candidate", "Only credit entries can be marked as refunds.");
    }

    const categoryId = treatment === "transfer"
      ? null
      : (edits.categoryId !== undefined ? (edits.categoryId || null) : (candidate.suggestedCategoryId || null));

    const linkedOriginal = edits.linkedOriginal !== undefined
      ? edits.linkedOriginal
      : candidate.linkedOriginal;

    const collection = candidate.direction === "credit" ? "incomes" : "expenses";
    const approvedAt = now().toISOString();
    const recordId = `gmail/${candidateId}`;
    const exactAmountStr = minorToDecimalString(amountMinor, scale);

    const record = {
      id: recordId,
      name: merchant,
      currency,
      scale,
      amountMinor,
      // Store legacy major-unit field as exact decimal string (never float).
      amount: exactAmountStr,
      date,
      month: date.slice(0, 7),
      source: "gmail",
      sourceMeta: {
        kind: candidate.sourceKind === "statement_transaction" ? "gmail_statement" : "gmail_alert",
        candidateId,
        parserId: candidate.parserId,
        accountLabel: candidate.accountLabel,
        accountHint: candidate.accountHint,
        ...(candidate.reference ? { reference: candidate.reference } : {}),
        ...(linkedOriginal ? { linkedOriginal } : {}),
        importedAt: approvedAt,
      },
      ...(categoryId ? { categoryId } : {}),
      ...(treatment !== "standard" ? { cashTreatment: treatment } : {}),
    };

    const updated = await store.approveCandidateToLedger(uid, candidateId, {
      collection,
      record,
      candidatePatch: {
        status: "approved",
        merchant,
        amountMinor,
        currency,
        scale,
        date,
        treatment,
        suggestedCategoryId: categoryId,
        linkedOriginal: linkedOriginal || null,
        reviewedAt: approvedAt,
        updatedAt: approvedAt,
      },
    });

    logger.info({ event: "candidate_approved", status: "approved" });
    return updated;
  }

  async function rejectCandidate({ uid, candidateId }) {
    const existing = await store.getCandidate(uid, candidateId);
    if (!existing) throw new MailSourceError("not_found", "Candidate not found.");
    if (existing.status !== "pending") throw new MailSourceError("already_reviewed", "Candidate has already been reviewed.");
    const ts = now().toISOString();
    const updated = await store.updateCandidate(uid, candidateId, {
      status: "rejected",
      reviewedAt: ts,
      updatedAt: ts,
    });
    logger.info({ event: "candidate_rejected", status: "rejected" });
    return updated;
  }

  async function resolveDuplicate({ uid, candidateId }) {
    const existing = await store.getCandidate(uid, candidateId);
    if (!existing) throw new MailSourceError("not_found", "Candidate not found.");
    if (existing.status !== "pending") throw new MailSourceError("already_reviewed", "Candidate has already been reviewed.");
    const ts = now().toISOString();
    const updated = await store.updateCandidate(uid, candidateId, {
      status: "duplicate_resolved",
      reviewedAt: ts,
      updatedAt: ts,
    });
    logger.info({ event: "candidate_duplicate_resolved", status: "duplicate_resolved" });
    return updated;
  }

  return {
    listCandidates,
    approveCandidate,
    rejectCandidate,
    resolveDuplicate,
  };
}
