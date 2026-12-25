import { statementAmount } from "./statement";

const charges = {
  brokerage: ["brokerage", "brokerage charges", "brokerage amount"],
  exchange: ["exchange charges", "exchange transaction charges", "transaction charges", "exchange txn charges"],
  stt: ["stt", "stt charges", "securities transaction tax"],
  sebi: ["sebi charges", "sebi fees", "sebi turnover charges", "sebi turnover fees"],
  stamp: ["stamp duty", "stamp charges"],
  gst: ["gst", "total gst", "gst amount"],
  cgst: ["cgst", "cgst amount"],
  sgst: ["sgst", "sgst amount"],
  igst: ["igst", "igst amount"],
  other: ["other charges", "other fees"],
  dp: ["dp charges"],
  ipft: ["ipft", "ipft charges"],
};

// Recognize a closed set of charge labels. A missing charge is not an implied zero.
export function feeComponents(header) {
  const parts = [];
  const seen = new Set();
  let ambiguous = false;
  header.forEach((cell, index) => {
    const label = String(cell ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/ (?:in )?(?:inr|rs|rupees)$/, "");
    const kind = Object.keys(charges).find(key => charges[key].includes(label));
    if (kind) {
      if (seen.has(kind) || /[$€£]/.test(cell)) ambiguous = true;
      seen.add(kind);
      parts.push({ index, label });
    } else if (/\b(fees?|charges?|brokerage|tax(?:es)?|[ics]?gst|stt|sebi|duty|cess|ipft|levy|levies)\b/.test(label)) {
      ambiguous = true;
    }
  });
  if (seen.has("gst") && ["cgst", "sgst", "igst"].some(key => seen.has(key))) ambiguous = true;
  return { parts, ambiguous };
}

export function sumCharges(cells, parts) {
  let total = 0;
  for (const { index } of parts) {
    const text = String(cells[index] ?? "").trim();
    const value = statementAmount(text);
    if (!text || text === "-" || value === null || value < 0) return null;
    total += value;
    if (!Number.isSafeInteger(total)) return null;
  }
  const digits = String(total).padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}
