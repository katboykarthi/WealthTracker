import { parseMoneyToMinor } from "../money.mjs";
import { parseAlertDate, sanitizeMerchant, sanitizeReference } from "../text.mjs";

export const AMAZON_ICICI_CC_PARSER_ID = "amazon_icici_cc_alert";
export const AMAZON_ICICI_CC_PARSER_VERSION = "1.0.0";

const ICICI_CARD_MARKER = /\b(?:amazon\s+pay\s+icici|icici\s+bank\s+credit\s+card)\b/i;
const CARD_MASK = /\b(?:card|xx+|x|\*+)\s*(?:ending\s+)?(\d{4})\b/i;
const REF_PATTERN = /\b(?:ref(?:erence)?(?:\s*(?:no\.?|number|id))?|txn\s*(?:id|ref)|arn)\s*[:#-]?\s*([A-Za-z0-9/-]{6,40})\b/i;
const DATE_PATTERN = /\bon\s+([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}[-/\s](?:\d{1,2}|[A-Za-z]{3,9})[-/,\s]+\d{2,4}|\d{4}-\d{2}-\d{2})\b/i;
const REFUND_PATTERN = /\b(refund(?:ed)?|reversal|reversed|chargeback|credit\s+adjustment)\b/i;
const PAYMENT_PATTERN = /\b(payment\s+(?:of|received)|bill\s+payment|thank\s+you\s+for\s+paying|credited\s+towards\s+your.*?card)\b/i;

const SPEND_PATTERN = /transaction\s+of\s+(INR|Rs\.?|₹|USD|\$)\s*([\d,]+(?:\.\d{1,2})?)\s+has\s+been\s+made\s+on\s+(?:your\s+)?(?:Amazon\s+Pay\s+)?ICICI\s+Bank\s+Credit\s+Card\s+(?:XX+|\*+|ending\s+)?(\d{4})?(?:[\s\S]{0,120}?\bInfo\s*:\s*([^.\n]{2,80})|[\s\S]{0,120}?\bat\s+([^.\n]{2,80}))?/i;
const CREDIT_PATTERN = /(INR|Rs\.?|₹|USD|\$)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:has\s+been\s+)?(?:received|credited|refunded|reversed)(?:[\s\S]{0,100}?(?:Amazon\s+Pay\s+)?ICICI\s+Bank\s+Credit\s+Card\s*(?:XX+|\*+|ending\s+)?(\d{4})?)?/i;

function cleanMerchant(raw) {
  return sanitizeMerchant(
    String(raw || "")
      .replace(/\b(?:on\s+\d|on\s+[A-Za-z]{3}\s+\d|avl\b|available\b|credit\s+limit\b|ref\s+no\b|to\s+dispute\b|if\s+you\b).*$/i, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Deterministic parser for Amazon Pay ICICI Credit Card alerts.
 */
export function parseAmazonIciciCcAlert({ bankId, subject, text, internalDateMs }) {
  if (bankId !== "icici") return null;
  const combined = `${subject}\n${text}`;
  if (!ICICI_CARD_MARKER.test(combined)) return null;

  let direction = null;
  let currencyRaw = "INR";
  let amountRaw = null;
  let mask = null;
  let merchantRaw = null;

  const spendMatch = SPEND_PATTERN.exec(combined);
  if (spendMatch) {
    direction = "debit";
    currencyRaw = spendMatch[1];
    amountRaw = spendMatch[2];
    mask = spendMatch[3] || null;
    merchantRaw = spendMatch[4] || spendMatch[5] || null;
  } else {
    const creditMatch = CREDIT_PATTERN.exec(combined);
    if (creditMatch) {
      direction = "credit";
      currencyRaw = creditMatch[1];
      amountRaw = creditMatch[2];
      mask = creditMatch[3] || null;
    }
  }

  if (!direction || !amountRaw) return null;
  const money = parseMoneyToMinor(amountRaw, currencyRaw);
  if (!money) return null;

  const accountMask = mask || CARD_MASK.exec(combined)?.[1] || null;
  const ref = REF_PATTERN.exec(combined)?.[1] || null;
  const dateRaw = DATE_PATTERN.exec(combined)?.[1] || null;
  const date = parseAlertDate(dateRaw, internalDateMs);
  if (!date) return null;

  const isRefund = direction === "credit" && REFUND_PATTERN.test(combined);
  const isPayment = direction === "credit" && !isRefund && PAYMENT_PATTERN.test(combined);

  let treatment = "standard";
  let sourceKind = "alert";
  if (isPayment) {
    treatment = "transfer";
    sourceKind = "card_payment";
  } else if (isRefund) {
    treatment = "refund";
    sourceKind = "refund";
  }

  return {
    parserId: AMAZON_ICICI_CC_PARSER_ID,
    parserVersion: AMAZON_ICICI_CC_PARSER_VERSION,
    accountIdKey: "amazon_icici_cc",
    accountLabel: "Amazon ICICI CC",
    accountHint: accountMask ? `XXXX${accountMask}` : "AMZICICI",
    direction,
    ...money,
    date,
    merchant: cleanMerchant(merchantRaw) || (isPayment ? "Amazon ICICI CC bill payment" : isRefund ? "Amazon ICICI CC refund" : "Amazon ICICI CC spend"),
    reference: sanitizeReference(ref),
    treatment,
    sourceKind,
  };
}
