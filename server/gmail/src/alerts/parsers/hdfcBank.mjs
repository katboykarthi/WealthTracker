import { parseMoneyToMinor } from "../money.mjs";
import { parseAlertDate, sanitizeMerchant, sanitizeReference } from "../text.mjs";

export const HDFC_BANK_PARSER_ID = "hdfc_bank_alert";
export const HDFC_BANK_PARSER_VERSION = "1.0.0";

const REFUND_PATTERN = /\b(refund(?:ed)?|reversal|reversed|chargeback|failed\s+txn\s+reversal)\b/i;
const CARD_PAYMENT_PATTERN = /\b(credit\s+card\s+(?:bill\s+)?payment|payment\s+towards\s+(?:hdfc|icici|amazon\s+pay).*?card|cc\s+bill\s+pay|cred\s+(?:club|pay)|billdesk.*?card)\b/i;

const ACCOUNT_MASK_PATTERN = /\b(?:account|a\/c|acct)(?:\s+(?:no\.?|number))?\s*(?:ending|xx+|x|\*+)?\s*(\d{4})\b/i;
const REF_PATTERN = /\b(?:upi\s+(?:ref(?:erence)?|txn)(?:\s*(?:no\.?|number|id))?|ref(?:erence)?(?:\s*(?:no\.?|number|id))?|utr(?:\s*(?:no\.?|number))?)\s*[:#-]?\s*([A-Za-z0-9/-]{6,40})\b/i;
const DATE_PATTERN = /\bon\s+(\d{1,2}[-/\s](?:\d{1,2}|[A-Za-z]{3,9})[-/,\s]+\d{2,4}|\d{4}-\d{2}-\d{2})\b/i;

// Ordered patterns for HDFC Bank Savings/Current alerts (debited / credited / UPI / NEFT / IMPS / RTGS).
const DEBIT_PATTERNS = [
  /(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?debited\s+from\s+(?:your\s+)?(?:HDFC\s+Bank\s+)?(?:account|a\/c)\s+(?:ending\s+|xx+|\*+)?(\d{4})?(?:[\s\S]{0,120}?\b(?:to|at|towards|for|vpa)\s+([^.\n]{2,80}))?/i,
  /(?:debited|withdrawn)\s+(?:by|for|with)?\s*(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)(?:[\s\S]{0,120}?\b(?:to|at|towards|for|vpa)\s+([^.\n]{2,80}))?/i,
];

const CREDIT_PATTERNS = [
  /(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?credited\s+to\s+(?:your\s+)?(?:HDFC\s+Bank\s+)?(?:account|a\/c)\s+(?:ending\s+|xx+|\*+)?(\d{4})?(?:[\s\S]{0,120}?\b(?:from|by|via)\s+([^.\n]{2,80}))?/i,
  /(?:credited|received|deposited)\s+(?:by|with)?\s*(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)(?:[\s\S]{0,120}?\b(?:from|by|via)\s+([^.\n]{2,80}))?/i,
];

function cleanCounterparty(raw) {
  const trimmed = String(raw || "")
    .replace(/\b(?:on\s+\d|avl\b|available\b|bal(?:ance)?\b|upi\s+ref\b|ref\s+no\b|if\s+you\b|not\s+you\b).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return sanitizeMerchant(trimmed);
}

/**
 * Deterministic parser for HDFC Bank account alerts (first bank parser in Phase 2).
 * Rejects card alerts so they route to the dedicated HDFC RuPay / Millennia parsers.
 */
export function parseHdfcBankAlert({ bankId, subject, text, internalDateMs }) {
  if (bankId !== "hdfc") return null;
  const combined = `${subject}\n${text}`;
  // Let dedicated credit/debit card parsers claim card-specific messages.
  if (/\b(?:credit\s+card|rupay|millennia\s+(?:credit|debit)\s+card|debit\s+card)\b/i.test(subject) &&
      !/\b(?:account|a\/c)\b/i.test(subject)) {
    return null;
  }
  if (/\b(?:has\s+been\s+)?(?:spent|used)\s+on\s+(?:your\s+)?hdfc\s+bank\s+(?:rupay|millennia|credit|debit)\s+card\b/i.test(combined)) {
    return null;
  }

  let direction = null;
  let amountRaw = null;
  let capturedMask = null;
  let merchantRaw = null;

  for (const pattern of DEBIT_PATTERNS) {
    const match = pattern.exec(combined);
    if (match) {
      direction = "debit";
      amountRaw = match[1];
      capturedMask = match.length === 4 ? match[2] : null;
      merchantRaw = match.length === 4 ? match[3] : match[2];
      break;
    }
  }
  if (!direction) {
    for (const pattern of CREDIT_PATTERNS) {
      const match = pattern.exec(combined);
      if (match) {
        direction = "credit";
        amountRaw = match[1];
        capturedMask = match.length === 4 ? match[2] : null;
        merchantRaw = match.length === 4 ? match[3] : match[2];
        break;
      }
    }
  }
  if (!direction || !amountRaw) return null;

  const money = parseMoneyToMinor(amountRaw, "INR");
  if (!money) return null;

  const maskMatch = capturedMask || ACCOUNT_MASK_PATTERN.exec(combined)?.[1] || null;
  const refMatch = REF_PATTERN.exec(combined)?.[1] || null;
  const dateRaw = DATE_PATTERN.exec(combined)?.[1] || null;
  const date = parseAlertDate(dateRaw, internalDateMs);
  if (!date) return null;

  const isRefund = direction === "credit" && REFUND_PATTERN.test(combined);
  const isCardPayment = CARD_PAYMENT_PATTERN.test(combined);

  let treatment = "standard";
  let sourceKind = "alert";
  if (isCardPayment) {
    treatment = "transfer";
    sourceKind = "card_payment";
  } else if (isRefund) {
    treatment = "refund";
    sourceKind = "refund";
  }

  const merchant = cleanCounterparty(merchantRaw) || (isCardPayment ? "Credit card bill payment" : isRefund ? "Refund" : "HDFC Bank transaction");

  return {
    parserId: HDFC_BANK_PARSER_ID,
    parserVersion: HDFC_BANK_PARSER_VERSION,
    accountIdKey: "hdfc_bank",
    accountLabel: "HDFC Bank",
    accountHint: maskMatch ? `XXXX${maskMatch}` : "HDFC",
    direction,
    ...money,
    date,
    merchant,
    reference: sanitizeReference(refMatch),
    treatment,
    sourceKind,
  };
}
