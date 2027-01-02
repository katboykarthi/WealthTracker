import { HistoryExpiredError, MailSourceError, TokenRevokedError, assertMailSource } from "./interface.mjs";

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

function formatGmailAfterDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}/${month}/${day}`;
}

function buildError(status, fallbackCode) {
  if (status === 401) return new TokenRevokedError();
  if (status === 403) return new MailSourceError("gmail_forbidden", "Gmail read-only access was denied.");
  if (status === 429) return new MailSourceError("gmail_rate_limited", "Gmail API rate limit reached.");
  return new MailSourceError(fallbackCode, `Gmail API request failed with HTTP ${status}.`);
}

function collectAttachments(payload, acc = []) {
  if (!payload || typeof payload !== "object") return acc;
  if (payload.filename && payload.body?.attachmentId) {
    acc.push({
      attachmentId: payload.body.attachmentId,
      filename: payload.filename,
      mimeType: payload.mimeType || "application/octet-stream",
      size: Number.isSafeInteger(payload.body.size) ? payload.body.size : 0,
    });
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) collectAttachments(part, acc);
  }
  return acc;
}

function headersToMap(headers) {
  const map = {};
  if (!Array.isArray(headers)) return map;
  for (const h of headers) {
    if (!h?.name || typeof h.value !== "string") continue;
    const key = h.name.toLowerCase();
    if (map[key]) {
      map[key] = Array.isArray(map[key]) ? [...map[key], h.value] : [map[key], h.value];
    } else {
      map[key] = h.value;
    }
  }
  return map;
}

/**
 * Gmail REST API implementation of MailSource (strictly read-only endpoints).
 * Content and attachments returned from getMessage/getAttachment must remain
 * ephemeral in memory and never be persisted or logged.
 */
export function createGmailApiMailSource({ getAccessToken, fetchImpl = globalThis.fetch }) {
  async function request(path, { isHistory = false } = {}) {
    const accessToken = await getAccessToken();
    const res = await fetchImpl(`${GMAIL_API_BASE}${path}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    if (res.status === 404 && isHistory) {
      throw new HistoryExpiredError();
    }
    if (!res.ok) {
      throw buildError(res.status, "gmail_api_error");
    }
    return res.json();
  }

  return assertMailSource({
    async getProfile() {
      const data = await request("/profile");
      return {
        emailAddress: String(data.emailAddress || "").trim().toLowerCase(),
        historyId: data.historyId ? String(data.historyId) : null,
      };
    },

    async listMessagesSince({ afterDate, query = "", pageToken = null, maxResults = 100 }) {
      const clauses = [];
      if (afterDate instanceof Date && Number.isFinite(afterDate.getTime())) {
        clauses.push(`after:${formatGmailAfterDate(afterDate)}`);
      }
      if (query && typeof query === "string") clauses.push(query.trim());
      const params = new URLSearchParams({
        maxResults: String(Math.min(Math.max(1, maxResults), 500)),
      });
      if (clauses.length) params.set("q", clauses.join(" "));
      if (pageToken) params.set("pageToken", String(pageToken));
      const data = await request(`/messages?${params.toString()}`);
      const messageIds = Array.isArray(data.messages) ? data.messages.map(m => String(m.id)).filter(Boolean) : [];
      return {
        messageIds,
        nextPageToken: data.nextPageToken ? String(data.nextPageToken) : null,
      };
    },

    async getHistory({ startHistoryId, pageToken = null, maxResults = 100 }) {
      const params = new URLSearchParams({
        startHistoryId: String(startHistoryId),
        historyTypes: "messageAdded",
        maxResults: String(Math.min(Math.max(1, maxResults), 500)),
      });
      if (pageToken) params.set("pageToken", String(pageToken));
      const data = await request(`/history?${params.toString()}`, { isHistory: true });
      const added = new Set();
      if (Array.isArray(data.history)) {
        for (const record of data.history) {
          for (const item of record.messagesAdded || []) {
            if (item?.message?.id) added.add(String(item.message.id));
          }
        }
      }
      return {
        messageIds: [...added],
        historyId: data.historyId ? String(data.historyId) : null,
        nextPageToken: data.nextPageToken ? String(data.nextPageToken) : null,
      };
    },

    async getMessage({ messageId }) {
      const id = encodeURIComponent(String(messageId));
      const data = await request(`/messages/${id}?format=full`);
      return {
        id: String(data.id),
        historyId: data.historyId ? String(data.historyId) : null,
        internalDateMs: data.internalDate ? Number.parseInt(String(data.internalDate), 10) : null,
        headers: headersToMap(data.payload?.headers),
        payload: data.payload || null,
        attachments: collectAttachments(data.payload),
      };
    },

    async getAttachment({ messageId, attachmentId }) {
      const msg = encodeURIComponent(String(messageId));
      const att = encodeURIComponent(String(attachmentId));
      const data = await request(`/messages/${msg}/attachments/${att}`);
      if (typeof data.data !== "string") {
        throw new MailSourceError("gmail_attachment_invalid", "Attachment data missing.");
      }
      return Buffer.from(data.data, "base64url");
    },
  });
}
