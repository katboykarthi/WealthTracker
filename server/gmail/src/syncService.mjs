import { ALLOWED_SCHEDULE_MINUTES, GMAIL_READONLY_SCOPE, normalizeEmail } from "./config.mjs";
import { decryptSecret, encryptSecret, randomToken, sha256Hex } from "./crypto.mjs";
import { HistoryExpiredError, MailSourceError, TokenRevokedError } from "./mailSource/interface.mjs";
import { createGmailApiMailSource } from "./mailSource/gmailApi.mjs";
import {
  buildAuthorizationUrl,
  exchangeAuthCode,
  fetchVerifiedGoogleAccount,
  refreshAccessToken,
  revokeOAuthToken,
} from "./oauth.mjs";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const MAX_MESSAGES_PER_RUN = 500;

function computeNextRunAt(enabled, frequencyMinutes, fromDate = new Date()) {
  if (!enabled || !frequencyMinutes) return null;
  return new Date(fromDate.getTime() + frequencyMinutes * 60 * 1000).toISOString();
}

function tokenAad(uid) {
  return `wealthtracker:gmail-refresh-token:${uid}`;
}

export function createGmailSyncService({
  config,
  store,
  logger,
  fetchImpl = globalThis.fetch,
  mailSourceFactory = createGmailApiMailSource,
  now = () => new Date(),
  // Phase 2 hooks in deterministic bank alert parser here; Phase 1 records metadata-only seen entries.
  onMessage = null,
}) {
  const activeSyncs = new Set();

  function assertAllowedEmail(email, firebaseEmail = null) {
    const normalized = normalizeEmail(email);
    if (!normalized || normalized !== config.allowedEmail) {
      throw new MailSourceError("email_not_allowed", "Only the configured Gmail account may connect.");
    }
    if (firebaseEmail !== null && normalizeEmail(firebaseEmail) !== config.allowedEmail) {
      throw new MailSourceError("email_not_allowed", "Signed-in account does not match the allowed Gmail account.");
    }
  }

  async function startOAuth({ uid, email, emailVerified }) {
    if (!emailVerified) {
      throw new MailSourceError("email_unverified", "A verified Google email is required.");
    }
    assertAllowedEmail(email);
    const state = randomToken(32);
    const stateHash = sha256Hex(state);
    await store.saveOAuthState(stateHash, {
      uid,
      expectedEmail: config.allowedEmail,
      createdAt: now().toISOString(),
      expiresAtMs: now().getTime() + OAUTH_STATE_TTL_MS,
    });
    const url = buildAuthorizationUrl({
      clientId: config.oauth.clientId,
      redirectUri: config.oauth.redirectUri,
      state,
      loginHint: config.allowedEmail,
    });
    logger.info({ event: "oauth_start", status: "ok" });
    return { url };
  }

  async function completeOAuth({ code, state }) {
    if (!code || !state) {
      throw new MailSourceError("oauth_invalid_callback", "Missing authorization code or state.");
    }
    const stateHash = sha256Hex(state);
    const stateRecord = await store.consumeOAuthState(stateHash, now().getTime());
    if (!stateRecord?.uid) {
      throw new MailSourceError("oauth_invalid_state", "OAuth session expired or invalid. Please retry.");
    }
    const { uid } = stateRecord;
    const tokens = await exchangeAuthCode({
      code,
      clientId: config.oauth.clientId,
      clientSecret: config.oauth.clientSecret,
      redirectUri: config.oauth.redirectUri,
      fetchImpl,
    });

    const account = await fetchVerifiedGoogleAccount(tokens.accessToken, { fetchImpl });
    if (!account.emailVerified || account.email !== config.allowedEmail) {
      await revokeOAuthToken(tokens.refreshToken || tokens.accessToken, { fetchImpl });
      logger.warn({ event: "oauth_rejected_account", status: "denied", code: "email_not_allowed" });
      throw new MailSourceError("email_not_allowed", "Connected Gmail account is not permitted.");
    }

    const existingSecret = await store.getSecret(uid);
    let encryptedRefreshToken = existingSecret?.encryptedRefreshToken || null;
    if (tokens.refreshToken) {
      encryptedRefreshToken = encryptSecret(tokens.refreshToken, config.encryption.key, {
        keyVersion: config.encryption.keyVersion,
        aad: tokenAad(uid),
      });
    }
    if (!encryptedRefreshToken) {
      throw new MailSourceError("oauth_missing_refresh_token", "No offline refresh token returned. Reconnect and approve consent.");
    }

    const timestamp = now().toISOString();
    await store.setSecret(uid, {
      encryptedRefreshToken,
      googleSub: account.sub,
      googleEmail: account.email,
      scopes: [GMAIL_READONLY_SCOPE],
      tokenStatus: "active",
      updatedAt: timestamp,
    });

    const existingConn = await store.getConnection(uid);
    const schedule = existingConn?.schedule || {
      enabled: false,
      frequencyMinutes: 1440,
      nextRunAt: null,
    };
    if (schedule.enabled && !schedule.nextRunAt) {
      schedule.nextRunAt = computeNextRunAt(true, schedule.frequencyMinutes, now());
    }

    await store.setConnection(uid, {
      status: "connected",
      accountEmail: account.email,
      scope: GMAIL_READONLY_SCOPE,
      connectedAt: existingConn?.connectedAt || timestamp,
      reconnectedAt: existingConn?.connectedAt ? timestamp : null,
      lastHistoryId: existingConn?.lastHistoryId || null,
      initialBackfillDays: config.initialLookbackDays,
      backfillComplete: Boolean(existingConn?.backfillComplete),
      schedule,
      lastErrorCode: null,
      updatedAt: timestamp,
    });

    logger.info({ event: "oauth_complete", status: "connected" });
    return { uid, status: "connected" };
  }

  async function buildMailSource(uid) {
    const secret = await store.getSecret(uid);
    if (!secret?.encryptedRefreshToken) {
      throw new TokenRevokedError("No Gmail credentials found.");
    }
    const refreshToken = decryptSecret(secret.encryptedRefreshToken, config.encryption.key, {
      aad: tokenAad(uid),
    });
    let cachedAccessToken = null;
    let cachedExpiresAtMs = 0;

    async function getAccessToken() {
      if (cachedAccessToken && now().getTime() < cachedExpiresAtMs - 60_000) {
        return cachedAccessToken;
      }
      const refreshed = await refreshAccessToken({
        refreshToken,
        clientId: config.oauth.clientId,
        clientSecret: config.oauth.clientSecret,
        fetchImpl,
      });
      cachedAccessToken = refreshed.accessToken;
      cachedExpiresAtMs = now().getTime() + refreshed.expiresIn * 1000;
      return cachedAccessToken;
    }

    return mailSourceFactory({ getAccessToken, fetchImpl });
  }

  async function listAllMessagesSince(mailSource, afterDate) {
    const ids = [];
    let pageToken = null;
    do {
      const page = await mailSource.listMessagesSince({ afterDate, pageToken, maxResults: 100 });
      for (const id of page.messageIds) {
        if (ids.length >= MAX_MESSAGES_PER_RUN) return ids;
        ids.push(id);
      }
      pageToken = page.nextPageToken;
    } while (pageToken && ids.length < MAX_MESSAGES_PER_RUN);
    return ids;
  }

  async function listAllHistory(mailSource, startHistoryId) {
    const ids = new Set();
    let latestHistoryId = startHistoryId;
    let pageToken = null;
    do {
      const page = await mailSource.getHistory({ startHistoryId, pageToken, maxResults: 100 });
      for (const id of page.messageIds) {
        if (ids.size < MAX_MESSAGES_PER_RUN) ids.add(id);
      }
      if (page.historyId) latestHistoryId = page.historyId;
      pageToken = page.nextPageToken;
    } while (pageToken && ids.size < MAX_MESSAGES_PER_RUN);
    return { messageIds: [...ids], historyId: latestHistoryId };
  }

  async function syncNow({ uid, trigger = "manual" }) {
    if (activeSyncs.has(uid)) {
      throw new MailSourceError("sync_in_progress", "A sync is already running.");
    }
    const conn = await store.getConnection(uid);
    if (!conn || conn.status === "disconnected") {
      throw new MailSourceError("not_connected", "Gmail is not connected.");
    }
    if (conn.status === "needs_reconnect") {
      throw new TokenRevokedError();
    }

    activeSyncs.add(uid);
    const startedDate = now();
    const runId = `${startedDate.getTime()}-${randomToken(6)}`;
    let mode = !conn.backfillComplete || !conn.lastHistoryId ? "initial" : (trigger === "manual" ? "manual" : "incremental");

    const stats = {
      messagesScanned: 0,
      messagesAccepted: 0,
      messagesRejectedSender: 0,
      messagesRejectedAuth: 0,
      candidatesCreated: 0,
      duplicatesSkipped: 0,
      errorsCount: 0,
    };
    const safeErrorCodes = [];

    await store.createSyncRun(uid, runId, {
      mode,
      trigger,
      status: "running",
      startedAt: startedDate.toISOString(),
      finishedAt: null,
      ...stats,
      safeErrorCodes,
    });

    try {
      const mailSource = await buildMailSource(uid);
      const profile = await mailSource.getProfile();
      assertAllowedEmail(profile.emailAddress);

      let messageIds = [];
      let nextHistoryId = profile.historyId || conn.lastHistoryId;
      const lookbackDays = conn.initialBackfillDays || config.initialLookbackDays;
      const lookbackDate = new Date(startedDate.getTime() - lookbackDays * 86_400_000);

      if (!conn.backfillComplete || !conn.lastHistoryId) {
        mode = "initial";
        messageIds = await listAllMessagesSince(mailSource, lookbackDate);
      } else {
        try {
          const hist = await listAllHistory(mailSource, conn.lastHistoryId);
          messageIds = hist.messageIds;
          if (hist.historyId) nextHistoryId = hist.historyId;
        } catch (err) {
          if (err instanceof HistoryExpiredError) {
            // History ID expired: rescan the lookback window; seenMessages guarantees no duplicates.
            mode = "history_expired_rescan";
            messageIds = await listAllMessagesSince(mailSource, lookbackDate);
            nextHistoryId = profile.historyId || nextHistoryId;
          } else {
            throw err;
          }
        }
      }

      for (const messageId of messageIds) {
        const messageIdHash = sha256Hex(messageId);
        if (await store.hasSeenMessage(uid, messageIdHash)) {
          stats.duplicatesSkipped += 1;
          continue;
        }
        stats.messagesScanned += 1;
        let outcome = "indexed_phase1";
        let parserId = null;
        let attachmentCount = 0;

        try {
          const message = await mailSource.getMessage({ messageId });
          attachmentCount = Array.isArray(message.attachments) ? message.attachments.length : 0;
          if (typeof onMessage === "function") {
            const result = await onMessage({ uid, message, messageIdHash, mailSource });
            outcome = result?.outcome || "processed";
            parserId = result?.parserId || null;
            if (outcome === "accepted") stats.messagesAccepted += 1;
            else if (outcome === "rejected_sender") stats.messagesRejectedSender += 1;
            else if (outcome === "rejected_auth") stats.messagesRejectedAuth += 1;
            else if (outcome === "duplicate") stats.duplicatesSkipped += 1;
            if (result?.candidatesCreated) stats.candidatesCreated += result.candidatesCreated;
          }
        } catch (msgErr) {
          stats.errorsCount += 1;
          const code = msgErr?.code && typeof msgErr.code === "string" ? msgErr.code : "message_error";
          if (!safeErrorCodes.includes(code) && safeErrorCodes.length < 10) safeErrorCodes.push(code);
          outcome = "error";
        }

        // Never store raw email bodies, HTML, headers, subjects, or attachments.
        await store.recordSeenMessage(uid, messageIdHash, {
          messageIdHash,
          historyId: nextHistoryId || null,
          processedAt: now().toISOString(),
          outcome,
          parserId,
          attachmentCount,
        });
      }

      const finishedDate = now();
      const status = stats.errorsCount > 0 ? "partial" : "succeeded";
      await store.updateSyncRun(uid, runId, {
        mode,
        status,
        finishedAt: finishedDate.toISOString(),
        ...stats,
        safeErrorCodes,
      });

      const nextSchedule = conn.schedule
        ? {
          ...conn.schedule,
          nextRunAt: computeNextRunAt(conn.schedule.enabled, conn.schedule.frequencyMinutes, finishedDate),
        }
        : { enabled: false, frequencyMinutes: 1440, nextRunAt: null };

      await store.setConnection(uid, {
        status: "connected",
        lastHistoryId: nextHistoryId || null,
        backfillComplete: true,
        lastSyncAt: finishedDate.toISOString(),
        lastSuccessAt: finishedDate.toISOString(),
        lastErrorCode: null,
        schedule: nextSchedule,
        updatedAt: finishedDate.toISOString(),
      }, { merge: true });

      logger.info({
        event: "sync_finished",
        mode,
        status,
        durationMs: finishedDate.getTime() - startedDate.getTime(),
        ...stats,
      });
      return { runId, mode, status, ...stats, lastHistoryId: nextHistoryId || null };
    } catch (err) {
      const finishedDate = now();
      const code = err instanceof TokenRevokedError
        ? "needs_reconnect"
        : (err instanceof MailSourceError ? err.code : "sync_failed");
      if (!safeErrorCodes.includes(code)) safeErrorCodes.push(code);

      await store.updateSyncRun(uid, runId, {
        mode,
        status: "failed",
        finishedAt: finishedDate.toISOString(),
        ...stats,
        safeErrorCodes,
      });

      const nextConnStatus = err instanceof TokenRevokedError ? "needs_reconnect" : "error";
      await store.setConnection(uid, {
        status: nextConnStatus,
        lastSyncAt: finishedDate.toISOString(),
        lastErrorCode: code,
        updatedAt: finishedDate.toISOString(),
      }, { merge: true });

      if (err instanceof TokenRevokedError) {
        const secret = await store.getSecret(uid);
        if (secret) {
          await store.setSecret(uid, { ...secret, tokenStatus: "needs_reconnect", updatedAt: finishedDate.toISOString() });
        }
      }

      logger.warn({ event: "sync_failed", mode, status: nextConnStatus, code });
      throw err;
    } finally {
      activeSyncs.delete(uid);
    }
  }

  async function updateSchedule({ uid, enabled, frequencyMinutes }) {
    const conn = await store.getConnection(uid);
    if (!conn || conn.status === "disconnected") {
      throw new MailSourceError("not_connected", "Connect Gmail before configuring a schedule.");
    }
    const mins = Number(frequencyMinutes);
    if (!ALLOWED_SCHEDULE_MINUTES.includes(mins)) {
      throw new MailSourceError("invalid_schedule", "Unsupported sync frequency.");
    }
    const isEnabled = Boolean(enabled);
    const schedule = {
      enabled: isEnabled,
      frequencyMinutes: mins,
      nextRunAt: computeNextRunAt(isEnabled, mins, now()),
    };
    await store.setConnection(uid, { schedule, updatedAt: now().toISOString() }, { merge: true });
    logger.info({ event: "schedule_updated", status: isEnabled ? "enabled" : "disabled", frequencyMinutes: mins });
    return schedule;
  }

  async function getStatus({ uid }) {
    const conn = await store.getConnection(uid);
    if (!conn) {
      return {
        status: "disconnected",
        accountEmail: null,
        scope: GMAIL_READONLY_SCOPE,
        lastSyncAt: null,
        lastSuccessAt: null,
        backfillComplete: false,
        initialBackfillDays: config.initialLookbackDays,
        schedule: { enabled: false, frequencyMinutes: 1440, nextRunAt: null },
        lastErrorCode: null,
        syncHistory: [],
      };
    }
    const syncHistory = await store.listSyncRuns(uid, 20);
    return {
      status: conn.status,
      accountEmail: conn.accountEmail || null,
      scope: GMAIL_READONLY_SCOPE,
      connectedAt: conn.connectedAt || null,
      reconnectedAt: conn.reconnectedAt || null,
      lastSyncAt: conn.lastSyncAt || null,
      lastSuccessAt: conn.lastSuccessAt || null,
      backfillComplete: Boolean(conn.backfillComplete),
      initialBackfillDays: conn.initialBackfillDays || config.initialLookbackDays,
      schedule: conn.schedule || { enabled: false, frequencyMinutes: 1440, nextRunAt: null },
      lastErrorCode: conn.lastErrorCode || null,
      syncHistory,
    };
  }

  async function disconnect({ uid, confirmed }) {
    if (confirmed !== true) {
      throw new MailSourceError("confirmation_required", "Disconnect requires explicit confirmation.");
    }
    let revoked = false;
    const secret = await store.getSecret(uid);
    if (secret?.encryptedRefreshToken) {
      try {
        const refreshToken = decryptSecret(secret.encryptedRefreshToken, config.encryption.key, {
          aad: tokenAad(uid),
        });
        revoked = await revokeOAuthToken(refreshToken, { fetchImpl });
      } catch {
        // Still purge all stored secrets and derived records even if token cannot be decrypted or revoked remotely.
        revoked = false;
      }
    }
    const { purgedDocs, purgedLedgerRows } = await store.purgeUserGmailData(uid);
    logger.info({
      event: "gmail_disconnected",
      status: revoked ? "revoked_and_purged" : "purged",
      purgedDocs,
      purgedLedgerRows,
    });
    return { status: "disconnected", revoked, purgedDocs, purgedLedgerRows };
  }

  async function runScheduledSyncs() {
    const dueUids = await store.listDueConnections(now().toISOString());
    const results = [];
    for (const uid of dueUids) {
      try {
        results.push(await syncNow({ uid, trigger: "schedule" }));
      } catch (err) {
        results.push({ status: "failed", code: err?.code || "sync_failed" });
      }
    }
    return results;
  }

  return {
    startOAuth,
    completeOAuth,
    syncNow,
    updateSchedule,
    getStatus,
    disconnect,
    runScheduledSyncs,
  };
}
