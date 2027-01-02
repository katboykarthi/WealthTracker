import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import { GMAIL_READONLY_SCOPE } from "../src/config.mjs";
import { createLogger } from "../src/logger.mjs";
import { HistoryExpiredError, TokenRevokedError, assertMailSource } from "../src/mailSource/interface.mjs";
import { createInMemoryStore } from "../src/store.mjs";
import { createGmailSyncService } from "../src/syncService.mjs";

const ALLOWED_EMAIL = "owner@example.com";

function makeConfig() {
  return {
    port: 8787,
    allowedEmail: ALLOWED_EMAIL,
    allowedOrigin: "https://example.github.io",
    appRedirectUrl: "https://example.github.io/WealthTracker/",
    projectId: "demo-wealthtracker",
    oauth: {
      clientId: "client-id.apps.googleusercontent.com",
      clientSecret: "synthetic-client-secret",
      redirectUri: "http://localhost:8787/api/gmail/oauth/callback",
      scope: GMAIL_READONLY_SCOPE,
    },
    encryption: {
      key: crypto.randomBytes(32),
      keyVersion: 1,
    },
    cronSecret: "cron-secret-1234567890",
    initialLookbackDays: 90,
    internalScheduler: false,
  };
}

function makeFakeFetch({
  email = ALLOWED_EMAIL,
  emailVerified = true,
  scope = GMAIL_READONLY_SCOPE,
  refreshToken = "synthetic-refresh-token",
  refreshStatus = 200,
  refreshError = "",
  revokedTokens = [],
} = {}) {
  return async (url, opts = {}) => {
    const target = String(url);
    if (target.includes("oauth2.googleapis.com/token")) {
      const body = new URLSearchParams(opts.body || "");
      if (body.get("grant_type") === "authorization_code") {
        return new Response(JSON.stringify({
          access_token: "synthetic-access-token",
          refresh_token: refreshToken,
          expires_in: 3600,
          scope,
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (body.get("grant_type") === "refresh_token") {
        if (refreshStatus !== 200) {
          return new Response(JSON.stringify({ error: refreshError }), { status: refreshStatus });
        }
        return new Response(JSON.stringify({
          access_token: "refreshed-access-token",
          expires_in: 3600,
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
    }
    if (target.includes("openidconnect.googleapis.com/v1/userinfo")) {
      return new Response(JSON.stringify({
        sub: "google-sub-123",
        email,
        email_verified: emailVerified,
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (target.includes("oauth2.googleapis.com/revoke")) {
      const body = new URLSearchParams(opts.body || "");
      revokedTokens.push(body.get("token"));
      return new Response("{}", { status: 200 });
    }
    throw new Error(`Unexpected fetch URL: ${target}`);
  };
}

function makeFakeMailSource({
  email = ALLOWED_EMAIL,
  initialMessages = ["m1", "m2"],
  historyMessages = ["m3"],
  historyId = "h-100",
  expireHistory = false,
} = {}) {
  const seenGetCalls = [];
  let lastAfterDate = null;
  const source = assertMailSource({
    async getProfile() {
      return { emailAddress: email, historyId };
    },
    async listMessagesSince({ afterDate }) {
      lastAfterDate = afterDate;
      return { messageIds: initialMessages, nextPageToken: null };
    },
    async getHistory() {
      if (expireHistory) throw new HistoryExpiredError();
      return { messageIds: historyMessages, historyId: "h-200", nextPageToken: null };
    },
    async getMessage({ messageId }) {
      seenGetCalls.push(messageId);
      return {
        id: messageId,
        historyId,
        internalDateMs: Date.now(),
        headers: { from: "alerts@bank.example" },
        payload: { body: { data: "RAW_SECRET_BODY_DO_NOT_STORE" } },
        attachments: [],
      };
    },
    async getAttachment() {
      return Buffer.alloc(0);
    },
  });
  return { source, seenGetCalls, getLastAfterDate: () => lastAfterDate };
}

test("OAuth enforces gmail.readonly scope and rejects non-allowlisted email while revoking token", async () => {
  const config = makeConfig();
  const logger = createLogger(() => {});
  const revokedTokens = [];

  // 1. Non-allowlisted email rejected at startOAuth
  const store1 = createInMemoryStore();
  const svc1 = createGmailSyncService({ config, store: store1, logger, fetchImpl: makeFakeFetch() });
  await assert.rejects(
    () => svc1.startOAuth({ uid: "u1", email: "stranger@example.com", emailVerified: true }),
    { code: "email_not_allowed" }
  );

  // 2. Non-allowlisted email returned by Google callback is rejected and revoked
  const start = await svc1.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  const parsed = new URL(start.url);
  assert.equal(parsed.searchParams.get("scope"), GMAIL_READONLY_SCOPE);
  assert.equal(parsed.searchParams.get("access_type"), "offline");
  const state = parsed.searchParams.get("state");

  const svcWrongGoogle = createGmailSyncService({
    config,
    store: store1,
    logger,
    fetchImpl: makeFakeFetch({ email: "other@example.com", revokedTokens }),
  });
  await assert.rejects(
    () => svcWrongGoogle.completeOAuth({ code: "code-1", state }),
    { code: "email_not_allowed" }
  );
  assert.deepEqual(revokedTokens, ["synthetic-refresh-token"]);
  assert.equal(await store1.getSecret("u1"), null);

  // 3. Broader Gmail scope rejected
  const start2 = await svc1.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  const state2 = new URL(start2.url).searchParams.get("state");
  const svcBroadScope = createGmailSyncService({
    config,
    store: store1,
    logger,
    fetchImpl: makeFakeFetch({ scope: `${GMAIL_READONLY_SCOPE} https://www.googleapis.com/auth/gmail.modify` }),
  });
  await assert.rejects(
    () => svcBroadScope.completeOAuth({ code: "code-2", state: state2 }),
    { code: "oauth_scope_excessive" }
  );
});

test("First sync covers 90 days, incremental uses historyId, and expired history rescans without duplicates", async () => {
  const config = makeConfig();
  const store = createInMemoryStore();
  const logger = createLogger(() => {});
  const fixedNow = new Date("2027-01-02T12:00:00.000Z");

  let activeMail = makeFakeMailSource({ initialMessages: ["m1", "m2"], historyId: "h-100" });
  const service = createGmailSyncService({
    config,
    store,
    logger,
    fetchImpl: makeFakeFetch(),
    mailSourceFactory: () => activeMail.source,
    now: () => fixedNow,
  });

  const { url } = await service.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  await service.completeOAuth({ code: "c1", state: new URL(url).searchParams.get("state") });

  // Refresh token must be stored encrypted, never plaintext.
  const secretDoc = await store.getSecret("u1");
  assert.equal(secretDoc.encryptedRefreshToken.alg, "aes-256-gcm");
  assert.equal(JSON.stringify(secretDoc).includes("synthetic-refresh-token"), false);

  // 1. Initial 90-day backfill
  const first = await service.syncNow({ uid: "u1", trigger: "manual" });
  assert.equal(first.mode, "initial");
  assert.equal(first.messagesScanned, 2);
  assert.equal(first.duplicatesSkipped, 0);
  const diffDays = Math.round((fixedNow.getTime() - activeMail.getLastAfterDate().getTime()) / 86_400_000);
  assert.equal(diffDays, 90);
  assert.equal(store.__countSubcollection("u1", "seenMessages"), 2);

  // 2. Incremental sync adds only m3
  activeMail = makeFakeMailSource({ historyMessages: ["m2", "m3"], historyId: "h-100" });
  const second = await service.syncNow({ uid: "u1", trigger: "schedule" });
  assert.equal(second.mode, "incremental");
  assert.equal(second.messagesScanned, 1);
  assert.equal(second.duplicatesSkipped, 1);
  assert.deepEqual(activeMail.seenGetCalls, ["m3"]);

  // 3. History ID expired -> rescan 90 days; m1/m2/m3 skipped, only m4 fetched
  activeMail = makeFakeMailSource({ initialMessages: ["m1", "m2", "m3", "m4"], historyId: "h-900", expireHistory: true });
  const third = await service.syncNow({ uid: "u1", trigger: "manual" });
  assert.equal(third.mode, "history_expired_rescan");
  assert.equal(third.messagesScanned, 1);
  assert.equal(third.duplicatesSkipped, 3);
  assert.deepEqual(activeMail.seenGetCalls, ["m4"]);

  const status = await service.getStatus({ uid: "u1" });
  assert.equal(status.syncHistory.length, 3);
  assert.equal(status.lastErrorCode, null);
});

test("Revoked token marks connection as needs_reconnect", async () => {
  const config = makeConfig();
  const store = createInMemoryStore();
  const logger = createLogger(() => {});
  const service = createGmailSyncService({
    config,
    store,
    logger,
    fetchImpl: makeFakeFetch({ refreshStatus: 400, refreshError: "invalid_grant" }),
  });

  const { url } = await service.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  await service.completeOAuth({ code: "c1", state: new URL(url).searchParams.get("state") });

  await assert.rejects(() => service.syncNow({ uid: "u1" }), err => err instanceof TokenRevokedError);
  const status = await service.getStatus({ uid: "u1" });
  assert.equal(status.status, "needs_reconnect");
  assert.equal(status.lastErrorCode, "needs_reconnect");
});

test("Schedule configuration triggers due syncs via runScheduledSyncs", async () => {
  const config = makeConfig();
  const store = createInMemoryStore();
  const logger = createLogger(() => {});
  let clock = new Date("2027-01-02T10:00:00.000Z");
  const fake = makeFakeMailSource({ initialMessages: ["s1"], historyId: "h-1" });

  const service = createGmailSyncService({
    config,
    store,
    logger,
    fetchImpl: makeFakeFetch(),
    mailSourceFactory: () => fake.source,
    now: () => clock,
  });

  const { url } = await service.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  await service.completeOAuth({ code: "c1", state: new URL(url).searchParams.get("state") });

  const schedule = await service.updateSchedule({ uid: "u1", enabled: true, frequencyMinutes: 60 });
  assert.equal(schedule.nextRunAt, "2027-01-02T11:00:00.000Z");

  // Not due yet
  assert.equal((await service.runScheduledSyncs()).length, 0);

  // Advance clock past nextRunAt
  clock = new Date("2027-01-02T11:01:00.000Z");
  const runs = await service.runScheduledSyncs();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].status, "succeeded");
});

test("Disconnect requires confirmation, revokes token, and deletes tokens + all Gmail-derived data including approved transactions", async () => {
  const config = makeConfig();
  const revokedTokens = [];
  const store = createInMemoryStore({
    initialTrackerDocs: {
      u1: {
        incomes: [
          { id: "inc-manual", name: "Manual Salary", amount: "10000.00" },
          { id: "inc-gmail", source: "gmail", name: "Gmail Refund", amount: "500.00" },
        ],
        expenses: [
          { id: "exp-manual", name: "Manual Rent", amount: "3000.00" },
          { id: "exp-gmail", source: "gmail", sourceMeta: { kind: "gmail_alert" }, name: "Card Spend", amount: "1200.00" },
        ],
        snapshots: [
          { id: "snap-manual", value: 50000 },
          { id: "snap-gmail", source: "gmail", value: 1200 },
        ],
        accountBook: {
          version: 1,
          events: [
            { id: "ev-manual", group: "expenses", sourceId: "exp-manual", kind: "link" },
            { id: "ev-gmail", group: "expenses", sourceId: "exp-gmail", kind: "link" },
            { id: "ev-gmail-undo", kind: "undo", original: "ev-gmail" },
          ],
        },
      },
    },
  });
  const logger = createLogger(() => {});
  const fake = makeFakeMailSource({ initialMessages: ["m1"], historyId: "h-1" });
  const service = createGmailSyncService({
    config,
    store,
    logger,
    fetchImpl: makeFakeFetch({ revokedTokens }),
    mailSourceFactory: () => fake.source,
  });

  const { url } = await service.startOAuth({ uid: "u1", email: ALLOWED_EMAIL, emailVerified: true });
  await service.completeOAuth({ code: "c1", state: new URL(url).searchParams.get("state") });
  await service.syncNow({ uid: "u1" });
  await store.saveCandidate("u1", "cand-1", { source: "gmail", amountMinor: 120000 });

  await assert.rejects(() => service.disconnect({ uid: "u1", confirmed: false }), { code: "confirmation_required" });

  const result = await service.disconnect({ uid: "u1", confirmed: true });
  assert.equal(result.status, "disconnected");
  assert.equal(result.revoked, true);
  assert.deepEqual(revokedTokens, ["synthetic-refresh-token"]);
  assert.equal(await store.getSecret("u1"), null);
  assert.equal(await store.getConnection("u1"), null);
  assert.equal(store.__countSubcollection("u1", "seenMessages"), 0);
  assert.equal(store.__countSubcollection("u1", "syncRuns"), 0);
  assert.equal(store.__countSubcollection("u1", "candidates"), 0);

  const tracker = store.__getTrackerDoc("u1");
  assert.deepEqual(tracker.incomes.map(r => r.id), ["inc-manual"]);
  assert.deepEqual(tracker.expenses.map(r => r.id), ["exp-manual"]);
  assert.deepEqual(tracker.snapshots.map(r => r.id), ["snap-manual"]);
  assert.deepEqual(tracker.accountBook.events.map(e => e.id), ["ev-manual"]);
});
