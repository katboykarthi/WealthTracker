const MAX_BODY_CHARS = 32_768;
const MAX_DISPLAY_CHARS = 80;

function decodeHtmlEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    });
}

function stripHtml(html) {
  return decodeHtmlEntities(
    String(html || "")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/td|\/h[1-6])\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  );
}

function decodeBase64Url(data) {
  if (typeof data !== "string" || !data) return "";
  try {
    return Buffer.from(data, "base64url").toString("utf8");
  } catch {
    return "";
  }
}

function collectPartText(payload, acc = { plain: [], html: [] }) {
  if (!payload || typeof payload !== "object") return acc;
  const mime = String(payload.mimeType || "").toLowerCase();
  if (mime === "text/plain" && payload.body?.data) {
    acc.plain.push(decodeBase64Url(payload.body.data));
  } else if (mime === "text/html" && payload.body?.data) {
    acc.html.push(decodeBase64Url(payload.body.data));
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) collectPartText(part, acc);
  }
  return acc;
}

/**
 * Extracts untrusted plain text from a Gmail API message payload strictly in memory.
 * Never executes scripts or follows links; caps length to mitigate ReDoS/DoS.
 */
export function extractPlainText(payload) {
  const { plain, html } = collectPartText(payload);
  let raw = plain.length ? plain.join("\n") : (html.length ? stripHtml(html.join("\n")) : "");
  if (!raw && payload?.body?.data) {
    const fallback = decodeBase64Url(payload.body.data);
    raw = String(payload.mimeType || "").toLowerCase().includes("html") ? stripHtml(fallback) : fallback;
  }
  return raw
    .slice(0, MAX_BODY_CHARS)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function sanitizeMerchant(raw) {
  return String(raw ?? "")
    .normalize("NFKC")
    .replace(/[<>"'`]/g, "")
    .replace(/javascript:/gi, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DISPLAY_CHARS);
}

export function sanitizeReference(raw) {
  const cleaned = String(raw ?? "").trim().replace(/[^a-zA-Z0-9/_-]/g, "");
  return cleaned ? cleaned.slice(0, 48) : null;
}

export function headerValue(headers, name) {
  if (!headers || typeof headers !== "object") return "";
  const val = headers[String(name).toLowerCase()];
  if (Array.isArray(val)) return String(val[0] || "");
  return typeof val === "string" ? val : "";
}

export function headerValues(headers, name) {
  if (!headers || typeof headers !== "object") return [];
  const val = headers[String(name).toLowerCase()];
  if (Array.isArray(val)) return val.map(v => String(v || ""));
  return typeof val === "string" && val ? [val] : [];
}

const MONTH_MAP = Object.freeze({
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
});

function validIsoDate(year, month, day) {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

export function parseAlertDate(raw, fallbackMs = null) {
  const text = String(raw ?? "").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return validIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dmyNum = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})$/.exec(text);
  if (dmyNum) {
    const year = Number(dmyNum[3]) < 100 ? 2000 + Number(dmyNum[3]) : Number(dmyNum[3]);
    return validIsoDate(year, Number(dmyNum[2]), Number(dmyNum[1]));
  }

  const dmyAlpha = /^(\d{1,2})[-/\s]([a-zA-Z]{3,9})[-/,\s]+(\d{2}|\d{4})$/.exec(text);
  if (dmyAlpha) {
    const month = MONTH_MAP[dmyAlpha[2].toLowerCase()];
    if (month) {
      const year = Number(dmyAlpha[3]) < 100 ? 2000 + Number(dmyAlpha[3]) : Number(dmyAlpha[3]);
      return validIsoDate(year, month, Number(dmyAlpha[1]));
    }
  }

  const mdyAlpha = /^([a-zA-Z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(text);
  if (mdyAlpha) {
    const month = MONTH_MAP[mdyAlpha[1].toLowerCase()];
    if (month) return validIsoDate(Number(mdyAlpha[3]), month, Number(mdyAlpha[2]));
  }

  if (typeof fallbackMs === "number" && Number.isFinite(fallbackMs)) {
    // Format internal Gmail timestamp in IST (UTC+05:30) for Indian bank/card alerts.
    const ist = new Date(fallbackMs + 5.5 * 3_600_000);
    return ist.toISOString().slice(0, 10);
  }
  return null;
}
