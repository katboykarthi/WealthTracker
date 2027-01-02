/**
 * Extracts a concise, human-readable display name from raw NEFT/UPI/IMPS/RTGS/POS
 * bank transaction descriptions without modifying the underlying stored record.
 * Falls back to the original description when no reliable merchant/party name is found.
 */
const PREFIX_RE = /^(?:UPI|NEFT|IMPS|RTGS|POS|ECOM|ACH|MMT|BIL|INB|MOB|ATM|NACH)[\s/-]+(?:CR|DR|WDL|DEP|PURCHASE|PYMT|PMT|IN|OUT|PAY)?[\s/-]*/i;
const NOISE_TOKEN_RE = /^(?:CR|DR|REF|TXN|UTR|POS|UPI|NEFT|IMPS|RTGS|ACH|PYMT|PMT|BANK|YESB|HDFC|ICIC|SBIN|AXIS|UTIB|KKBK|IDFB|PUNB|BARB|CNRB|INDB|MAHB|OKAXIS|OKHDFCBANK|OKICICI|OKSBI|YBL|IBL|AXL|PAYTM|NA)$/i;
const CODE_TOKEN_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/i; // IFSC code
const NUMBER_TOKEN_RE = /^[\d*#Xx/.-]{4,}$/;
const HANDLE_RE = /@[\w.-]+$/;

const PROSE_RULES = [
  [/^(?:upi|imps|neft|rtgs|ach|online|card|debit|credit)\s+(?:payment|transfer|txn|transaction|order|debit)\s+(?:to|from|at|for)\s+(.+)$/i, "$1"],
  [/^(?:monthly|annual|quarterly)\s+(salary|pension|rent|allowance|stipend)\s+(?:credited|paid|received|deposit(?:ed)?)$/i, "$1"],
  [/^(?:savings?|bank|fd|account)\s+(?:account\s+)?(interest)(?:\s+(?:paid|credited|received))+$/i, "$1"],
  [/^(dividend)(?:\s+(?:payment|payout|credit(?:ed)?|received|income))+$/i, "$1"],
  [/^(electricity|power|water|gas|broadband|internet|mobile|phone)\s+(?:board|bill|supply|utility)?\s*(?:payment|bill|recharge|autopay)$/i, "$1"],
  [/^(.+?)\s+(?:online\s+order|order\s+payment|seller\s+services(?:\s+pvt\.?\s+ltd\.?)?|india\s+pvt\.?\s+ltd\.?)$/i, "$1"],
];

function titleCase(text) {
  return text
    .toLowerCase()
    .replace(/\b([a-z])/g, char => char.toUpperCase())
    .replace(/\b(Pvt|Ltd|Llp|Inc|Co)\b/g, word => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

/**
 * Resolves the display label for a transaction:
 * 1. Explicit manual `displayName` override (never overwrites stored `raw` description)
 * 2. Local bank/prose simplification (no external AI)
 * 3. Original description fallback
 */
export function readableDescription(raw, displayName) {
  const original = String(raw ?? "").trim();
  const manual = String(displayName ?? "").trim();
  if (manual) {
    return { title: manual, raw: original, simplified: manual !== original, custom: true };
  }
  if (!original) return { title: "Untitled", raw: "", simplified: false };

  // Apply explicit conversational/merchant rules before bank-delimiter rules.
  for (const [pattern, replacement] of PROSE_RULES) {
    if (pattern.test(original)) {
      const cleaned = original.replace(pattern, replacement).replace(/\s{2,}/g, " ").trim();
      if (cleaned && cleaned.length >= 2 && cleaned.toLowerCase() !== original.toLowerCase()) {
        const titled = /^[a-z]/.test(cleaned) || (cleaned === cleaned.toUpperCase() && /[A-Z]{3,}/.test(cleaned))
          ? titleCase(cleaned)
          : cleaned;
        return { title: titled, raw: original, simplified: true };
      }
    }
  }

  if (!PREFIX_RE.test(original) && original.length <= 42) {
    return { title: original, raw: original, simplified: false };
  }

  // Split bank reference segments on hyphens, slashes, or pipes.
  const withoutPrefix = original.replace(PREFIX_RE, "");
  const parts = withoutPrefix
    .split(/[-/|]+/)
    .map(part => part.replace(HANDLE_RE, "").trim())
    .filter(Boolean);

  const candidates = parts.filter(part => {
    if (part.length < 2) return false;
    if (CODE_TOKEN_RE.test(part)) return false;
    if (NUMBER_TOKEN_RE.test(part)) return false;
    if (NOISE_TOKEN_RE.test(part)) return false;
    if (/^\d/.test(part) && !/[a-zA-Z]{3,}/.test(part)) return false;
    return /[a-zA-Z]{2,}/.test(part);
  });

  if (!candidates.length) {
    return { title: original, raw: original, simplified: false };
  }

  // Prefer the first clean multi-letter merchant/party token (e.g. "SWIGGY" or "ACME TECHNOLOGIES PVT LTD").
  let picked = candidates[0].replace(/\s{2,}/g, " ").trim();
  if (picked === picked.toUpperCase() && /[A-Z]{3,}/.test(picked)) {
    picked = titleCase(picked);
  }
  const simplified = picked.toLowerCase() !== original.toLowerCase();
  return { title: picked, raw: original, simplified };
}
