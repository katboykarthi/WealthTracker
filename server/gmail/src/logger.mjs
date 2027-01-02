// Allowlisted structured logger. Never logs tokens, passwords, email addresses,
// subjects, bodies, senders, headers, or financial amounts.
const ALLOWED_FIELDS = new Set([
  "event",
  "status",
  "mode",
  "code",
  "durationMs",
  "messagesScanned",
  "messagesAccepted",
  "messagesRejectedSender",
  "messagesRejectedAuth",
  "candidatesCreated",
  "duplicatesSkipped",
  "errorsCount",
  "purgedLedgerRows",
  "purgedDocs",
  "frequencyMinutes",
]);

function safeValue(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    // Reject anything resembling an email address, JWT, bearer token, or long text.
    if (value.includes("@") || value.length > 64 || /\s/.test(value)) return "[redacted]";
    return value;
  }
  return undefined;
}

export function createLogger(sink = line => console.log(line)) {
  function log(level, payload = {}) {
    const entry = { ts: new Date().toISOString(), level };
    for (const [key, value] of Object.entries(payload)) {
      if (!ALLOWED_FIELDS.has(key)) continue;
      const clean = safeValue(value);
      if (clean !== undefined) entry[key] = clean;
    }
    sink(JSON.stringify(entry));
  }
  return {
    info: payload => log("info", payload),
    warn: payload => log("warn", payload),
    error: payload => log("error", payload),
  };
}
