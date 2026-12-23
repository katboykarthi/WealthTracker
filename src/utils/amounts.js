import { SECURITY_SETTINGS } from "../constants";

// Parse the decimal string directly. Existing Firestore documents still store
// major units, so convert at the boundary when constructing a legacy record.
export function parsePaise(raw) {
  const text = String(raw ?? "").trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const paise = Number(match[1] + (match[2] || "").padEnd(2, "0"));
  return Number.isSafeInteger(paise) && paise <= SECURITY_SETTINGS.MAX_VALUE * 100 ? paise : null;
}
