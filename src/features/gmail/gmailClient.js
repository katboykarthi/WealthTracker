const ENDPOINT_STORAGE_KEY = "wealthtracker.gmail.endpoint.v1";

export const GMAIL_SCHEDULE_OPTIONS = Object.freeze([
  { value: 0, label: "Off (manual sync only)" },
  { value: 60, label: "Every hour" },
  { value: 360, label: "Every 6 hours" },
  { value: 720, label: "Every 12 hours" },
  { value: 1440, label: "Daily" },
  { value: 10080, label: "Weekly" },
]);

export function validateGmailEndpoint(raw) {
  const value = String(raw ?? "").trim().replace(/\/+$/, "");
  if (!value) return "";
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  const isLocal = parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !isLocal) return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function readGmailEndpoint() {
  try {
    const stored = window.localStorage?.getItem(ENDPOINT_STORAGE_KEY);
    const valid = validateGmailEndpoint(stored);
    if (valid) return valid;
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  try {
    const envUrl = typeof process !== "undefined" ? process.env?.VITE_GMAIL_API_URL : "";
    const valid = validateGmailEndpoint(envUrl);
    if (valid) return valid;
  } catch {
    // Ignore missing env.
  }
  return "";
}

export function saveGmailEndpoint(raw) {
  const valid = validateGmailEndpoint(raw);
  if (valid === null) return null;
  try {
    if (valid) window.localStorage?.setItem(ENDPOINT_STORAGE_KEY, valid);
    else window.localStorage?.removeItem(ENDPOINT_STORAGE_KEY);
  } catch {
    // Ignore storage write errors.
  }
  return valid;
}

export function mapGmailError(code) {
  switch (code) {
    case "email_not_allowed":
      return "Only the configured single-user Gmail account is permitted to connect.";
    case "email_unverified":
      return "A verified Google email address is required.";
    case "needs_reconnect":
      return "Gmail access expired or was revoked. Reconnect to resume syncing.";
    case "oauth_scope_excessive":
    case "oauth_scope_missing":
      return "Connection rejected. Only read-only Gmail access (gmail.readonly) is allowed.";
    case "oauth_invalid_state":
      return "The sign-in attempt expired. Start Connect Gmail again.";
    case "oauth_missing_refresh_token":
      return "Google did not return offline access. Reconnect and approve consent.";
    case "sync_in_progress":
      return "A sync is already running. Please wait for it to finish.";
    case "gmail_rate_limited":
      return "Gmail rate limit reached. Try syncing again shortly.";
    case "invalid_auth":
    case "missing_auth":
      return "Your WealthTracker session expired. Sign in again to manage Gmail import.";
    case "not_connected":
      return "Connect your Gmail account first.";
    case "confirmation_required":
      return "Confirm disconnection before removing Gmail data.";
    case "invalid_candidate":
      return "Check the edited description, amount, date, and report treatment.";
    case "already_reviewed":
      return "This alert was already reviewed. Refresh to see the latest status.";
    case "not_found":
      return "This alert is no longer available. Refresh to update the list.";
    case "offline":
      return "You are offline. Reconnect to talk to the Gmail sync server.";
    default:
      return "Could not reach the Gmail sync server. Check the server URL and try again.";
  }
}

/**
 * Formats integer minor units as an exact decimal string with locale grouping (no floats).
 */
export function formatMinorExact(amountMinor, currency = "INR", scale = 2) {
  if (!Number.isSafeInteger(amountMinor)) return "—";
  const neg = amountMinor < 0;
  const abs = Math.abs(amountMinor);
  const digits = String(abs).padStart(scale + 1, "0");
  const whole = scale > 0 ? digits.slice(0, -scale) : digits;
  const frac = scale > 0 ? digits.slice(-scale) : "";
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const grouped = BigInt(whole).toLocaleString(locale);
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${neg ? "-" : ""}${symbol}${grouped}${frac ? `.${frac}` : ""}`;
}

export function minorToExactInput(amountMinor, scale = 2) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) return "";
  if (scale === 0) return String(amountMinor);
  const digits = String(amountMinor).padStart(scale + 1, "0");
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

export function createGmailClient({ baseUrl, getIdToken, fetchImpl = globalThis.fetch }) {
  const endpoint = validateGmailEndpoint(baseUrl);
  if (!endpoint) {
    throw Object.assign(new Error("Invalid Gmail server URL."), { code: "invalid_endpoint" });
  }

  async function call(path, { method = "GET", body } = {}) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw Object.assign(new Error("Offline"), { code: "offline" });
    }
    const token = await getIdToken();
    if (!token) {
      throw Object.assign(new Error("Missing auth token."), { code: "missing_auth" });
    }
    const res = await fetchImpl(`${endpoint}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) {
      throw Object.assign(new Error("Gmail API request failed."), {
        code: data?.error || `http_${res.status}`,
        status: res.status,
      });
    }
    return data;
  }

  return {
    getStatus: () => call("/api/gmail/status"),
    startOAuth: () => call("/api/gmail/oauth/start", { method: "POST" }),
    syncNow: () => call("/api/gmail/sync", { method: "POST" }),
    updateSchedule: ({ enabled, frequencyMinutes }) => call("/api/gmail/schedule", {
      method: "PUT",
      body: { enabled, frequencyMinutes },
    }),
    disconnect: () => call("/api/gmail/disconnect", {
      method: "POST",
      body: { confirmed: true },
    }),
    listCandidates: () => call("/api/gmail/candidates"),
    approveCandidate: (id, edits = {}) => call(`/api/gmail/candidates/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: edits,
    }),
    rejectCandidate: id => call(`/api/gmail/candidates/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: {},
    }),
    resolveDuplicate: id => call(`/api/gmail/candidates/${encodeURIComponent(id)}/resolve-duplicate`, {
      method: "POST",
      body: {},
    }),
  };
}
