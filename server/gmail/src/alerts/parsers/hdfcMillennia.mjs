import { parseMoneyToMinor } from "../money.mjs";
import { parseAlertDate, sanitizeMerchant, sanitizeReference } from "../text.mjs";

export const HDFC_MILLENNIA_CC_PARSER_ID = "hdfc_millennia_cc_alert";
export const HDFC_MILLENNIA_DC_PARSER_ID = "hdfc_millennia_dc_alert";
export const HDFC_MILLENNIA_PARSER_VERSION = "1.0.0";

const MILLENNIA_MARKER = /\bmillennia\b/i;
const DEBIT_CARD_MARKER = /\bdebit\s+card\b/i;
const CARD_MASK = /\b(?:card|cc|dc)(?:\s+(?:ending|no\.?|number))?\s*(?:ending|xx+|x|\*+)?\s*(\d{4})\b/i;
const REF_PATTERN = /\b(?:ref(?:erence)?(?:\s*(?:no\.?|number|id))?|txn\s*(?:id|ref)|arn|utr)\s*[:#-]?\s*([A-Za-z0-9/-]{6,40})\b/i;
const DATE_PATTERN = /\bon\s+(\d{1,2}[-/\s](?:\d{1,2}|[A-Za-z]{3,9})[-/,\s]+\d{2,4}|\d{4}-\d{2}-\d{2})\b/i;
const REFUND_PATTERN = /\b(refund(?:ed)?|reversal|reversed|chargeback|credit\s+adjustment)\b/i;
const PAYMENT_PATTERN = /\b(payment\s+(?:of|received)|bill\s+payment|thank\s+you\s+for\s+your\s+payment|received\s+towards\s+your.*?card)\b/i;

const SPEND_PATTERN = /(?:Rs\.?|INR|₹|USD|\$)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?(?:spent|used|debited|withdrawn)\s+(?:on|using|at|from)\s+(?:your\s+)?(?:HDFC\s+Bank\s+)?Millennia\s+(?:Credit|Debit)\s+Card(?:\s+(?:ending|xx+|\*+)\s*(\d{4}))?(?:[\s\S]{0,100}?\b(?:at|to|towards)\s+([^.\n]{2,80}))?/i;
const CREDIT_PATTERN = /(?:(Rs\.?|INR|₹|USD|\$)\s*)?([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?(?:received|credited|reversed|refunded)(?:[\s\S]{0,80}?Millennia\s+(?:Credit|Debit)\s+Card(?:\s+(?:ending|xx+|\*+)\s*(\d{4}))?)?/i;

function currencyFromRaw(snippet) {
  if (/(?:USD|\$)/i.test(snippet)) return "USD";
  return "INR";
}

function cleanMerchant(raw) {
  return sanitizeMerchant(
    String(raw || "")
      .replace(/\b(?:on\s+\d|avl\b|available\b|credit\s+limit\b|bal(?:ance)?\b|ref\s+no\b|if\s+you\b|not\s+you\b).*$/i, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Deterministic parser for HDFC Millennia Credit Card and HDFC Millennia Debit Card alerts.
 */
export function parseHdfcMillenniaAlert({ bankId, subject, text, internalDateMs }) {
  if (bankId !== "hdfc") return null;
  const combined = `${subject}\n${text}`;
  if (!MILLENNIA_MARKER.test(combined)) return null;

  const isDebitCard = DEBIT_CARD_MARKER.test(combined);
  let direction = null;
  let amountRaw = null;
  let currencyHint = "INR";
  let mask = null;
  let merchantRaw = null;

  const spendMatch = SPEND_PATTERN.exec(combined);
  if (spendMatch) {
    direction = "debit";
    amountRaw = spendMatch[1];
    currencyHint = currencyFromRaw(spendMatch[0]);
    mask = spendMatch[2] || null;
    merchantRaw = spendMatch[3] || null;
  } else {
    const creditMatch = CREDIT_PATTERN.exec(combined);
    if (creditMatch) {
      direction = "credit";
      amountRaw = creditMatch[2];
      currencyHint = currencyFromRaw(creditMatch[1] || creditMatch[0]);
      mask = creditMatch[3] || null;
    }
  }

  if (!direction || !amountRaw) return null;
  const money = parseMoneyToMinor(amountRaw, currencyHint);
  if (!money) return null;

  const accountMask = mask || CARD_MASK.exec(combined)?.[1] || null;
  const ref = REF_PATTERN.exec(combined)?.[1] || null;
  const dateRaw = DATE_PATTERN.exec(combined)?.[1] || null;
  const date = parseAlertDate(dateRaw, internalDateMs);
  if (!date) return null;

  const isRefund = direction === "credit" && REFUND_PATTERN.test(combined);
  const isPayment = !isDebitCard && direction === "credit" && !isRefund && PAYMENT_PATTERN.test(combined);

  let treatment = "standard";
  let sourceKind = "alert";
  if (isPayment) {
    treatment = "transfer";
    sourceKind = "card_payment";
  } else if (isRefund) {
    treatment = "refund";
    sourceKind = "refund";
  }

  const label = isDebitCard ? "HDFC Millennia DC" : "HDFC Millennia CC";
  return {
    parserId: isDebitCard ? HDFC_MILLENNIA_DC_PARSER_ID : HDFC_MILLENNIA_CC_PARSER_ID,
    parserVersion: HDFC_MILLENNIA_PARSER_VERSION,
    accountIdKey: isDebitCard ? "hdfc_millennia_dc" : "hdfc_millennia_cc",
    accountLabel: label,
    accountHint: accountMask ? `XXXX${accountMask}` : (isDebitCard ? "MILDC" : "MILCC"),
    direction,
    ...money,
    date,
    merchant: cleanMerchant(merchantRaw) || (isPayment ? `${label} bill payment` : isRefund ? `${label} refund` : `${label} spend`),
    reference: sanitizeReference(ref),
    treatment,
    sourceKind,
  };
}
