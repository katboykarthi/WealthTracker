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

function titleCase(text) {
  return text
    .toLowerCase()
    .replace(/\b([a-z])/g, char => char.toUpperCase())
    .replace(/\b(Pvt|Ltd|Llp|Inc|Co)\b/g, word => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

export function readableDescription(raw) {
  const original = String(raw ?? "").trim();
  if (!original) return { title: "Untitled", raw: "", simplified: false };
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
