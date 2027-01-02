import { sha256Hex } from "../crypto.mjs";
import { verifySenderAndAuth } from "./authCheck.mjs";
import { categorizeMerchant } from "./categorize.mjs";
import { buildDedupeFingerprint, findPossibleDuplicates, findRefundOriginals } from "./dedupeAndLink.mjs";
import { extractPlainText, headerValue } from "./text.mjs";
import { parseHdfcBankAlert } from "./parsers/hdfcBank.mjs";
import { parseHdfcRupayCcAlert } from "./parsers/hdfcRupayCc.mjs";
import { parseHdfcMillenniaAlert } from "./parsers/hdfcMillennia.mjs";
import { parseAmazonIciciCcAlert } from "./parsers/amazonIciciCc.mjs";

// Specific card parsers run before the generic HDFC Bank parser.
export const ALERT_PARSERS = Object.freeze([
  parseHdfcRupayCcAlert,
  parseHdfcMillenniaAlert,
  parseHdfcBankAlert,
  parseAmazonIciciCcAlert,
]);

/**
 * Processes one untrusted Gmail message strictly in memory:
 * 1) Strict sender allowlist + aligned DKIM & DMARC pass (fail closed).
 * 2) Deterministic parsing (never sends data to AI).
 * 3) Exact dedupe + likely duplicate flagging + refund/reversal linking + categorization.
 * 4) Saves only structured metadata-tagged candidate (never raw email bodies).
 */
export function createAlertProcessor({ store, allowlist, parsers = ALERT_PARSERS, now = () => new Date() }) {
  return async function processAlertMessage({ uid, message, messageIdHash }) {
    const auth = verifySenderAndAuth(message?.headers, allowlist);
    if (!auth.ok) {
      return { outcome: auth.outcome, candidatesCreated: 0 };
    }

    const subject = headerValue(message.headers, "subject");
    const text = extractPlainText(message.payload);
    const input = {
      bankId: auth.bankId,
      subject,
      text,
      internalDateMs: message.internalDateMs ?? null,
    };

    let parsed = null;
    for (const parser of parsers) {
      parsed = parser(input);
      if (parsed) break;
    }
    if (!parsed) {
      return { outcome: "unmatched", candidatesCreated: 0 };
    }

    const dedupeFingerprint = buildDedupeFingerprint(parsed);
    const existingCandidates = await store.listCandidates(uid);
    if (existingCandidates.some(c => c.dedupeFingerprint === dedupeFingerprint)) {
      return { outcome: "duplicate", parserId: parsed.parserId, candidatesCreated: 0 };
    }

    const trackerDoc = await store.getTrackerDoc(uid);
    const withFingerprint = { ...parsed, dedupeFingerprint };
    const possibleDuplicateOf = findPossibleDuplicates(withFingerprint, { existingCandidates, trackerDoc });
    const refundMatches = findRefundOriginals(withFingerprint, { existingCandidates, trackerDoc });
    const category = categorizeMerchant(parsed, trackerDoc?.moneyPlan || null);

    const candidateId = sha256Hex(`${uid}:${messageIdHash}:${dedupeFingerprint}`).slice(0, 32);
    const bestRefund = refundMatches[0] || null;

    await store.saveCandidate(uid, candidateId, {
      source: "gmail",
      sourceKind: parsed.sourceKind,
      gmailMessageIdHash: messageIdHash,
      senderDomain: auth.senderDomain,
      dkimPass: true,
      dmarcPass: true,
      parserId: parsed.parserId,
      parserVersion: parsed.parserVersion,
      accountIdKey: parsed.accountIdKey,
      accountLabel: parsed.accountLabel,
      accountHint: parsed.accountHint,
      status: "pending",
      currency: parsed.currency,
      scale: parsed.scale,
      amountMinor: parsed.amountMinor,
      direction: parsed.direction,
      date: parsed.date,
      merchant: parsed.merchant,
      reference: parsed.reference,
      treatment: parsed.treatment,
      suggestedCategoryId: category.suggestedCategoryId,
      suggestedCategoryLabel: category.suggestedCategoryLabel,
      categorySource: category.categorySource,
      dedupeFingerprint,
      possibleDuplicateOf,
      refundMatches,
      linkedOriginal: bestRefund ? { targetKind: bestRefund.targetKind, targetId: bestRefund.targetId } : null,
      ledgerRecordRef: null,
      flags: [
        ...(possibleDuplicateOf.length ? ["possible_duplicate"] : []),
        ...(parsed.sourceKind === "card_payment" ? ["card_payment_transfer"] : []),
        ...(parsed.sourceKind === "refund" ? ["refund"] : []),
      ],
      createdAt: now().toISOString(),
      updatedAt: now().toISOString(),
    });

    return {
      outcome: "accepted",
      parserId: parsed.parserId,
      candidatesCreated: 1,
    };
  };
}
