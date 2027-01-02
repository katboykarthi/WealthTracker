export class MailSourceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "MailSourceError";
    this.code = code;
  }
}

export class HistoryExpiredError extends MailSourceError {
  constructor(message = "Gmail history ID expired.") {
    super("history_expired", message);
    this.name = "HistoryExpiredError";
  }
}

export class TokenRevokedError extends MailSourceError {
  constructor(message = "Mail access token revoked or expired.") {
    super("needs_reconnect", message);
    this.name = "TokenRevokedError";
  }
}

const REQUIRED_METHODS = [
  "getProfile",
  "listMessagesSince",
  "getHistory",
  "getMessage",
  "getAttachment",
];

/**
 * Validates that an adapter (Gmail REST API now, Gmail MCP in Phase 4) implements
 * the read-only mail source contract without mutating mailbox state.
 */
export function assertMailSource(source) {
  if (!source || typeof source !== "object") {
    throw new TypeError("MailSource must be an object.");
  }
  for (const method of REQUIRED_METHODS) {
    if (typeof source[method] !== "function") {
      throw new TypeError(`MailSource is missing required method: ${method}`);
    }
  }
  return source;
}
