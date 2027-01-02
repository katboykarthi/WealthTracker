import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import { GMAIL_READONLY_SCOPE } from "../src/config.mjs";
import { createLogger } from "../src/logger.mjs";
import { createInMemoryStore } from "../src/store.mjs";
import { createGmailSyncService } from "../src/syncService.mjs";
import { createRequestHandler } from "../src/handler.mjs";

function invoke(handler, { method = "GET", url = "/", headers = {}, body = null } = {}) {
  return new Promise(resolve => {
    const req = Readable.from(body === null ? [] : [JSON.stringify(body)]);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost:8787", ...headers };

    const resHeaders = {};
    let statusCode = 200;
    let payload = "";
    const res = {
      writeHead(code, hdrs = {}) {
        statusCode = code;
        Object.assign(resHeaders, hdrs);
      },
      end(chunk = "") {
        payload += String(chunk);
        resolve({ statusCode, headers: resHeaders, body: payload });
      },
    };
    handler(req, res);
  });
}

test("HTTP handler enforces auth, single-user email allowlist, cron secret, and safe CORS", async () => {
  const config = {
    port: 8787,
    allowedEmail: "owner@example.com",
    allowedOrigin: "https://example.github.io",
    appRedirectUrl: "https://example.github.io/WealthTracker/",
    projectId: "demo-wealthtracker",
    oauth: {
      clientId: "cid",
      clientSecret: "csecret",
      redirectUri: "http://localhost:8787/api/gmail/oauth/callback",
      scope: GMAIL_READONLY_SCOPE,
    },
    encryption: { key: crypto.randomBytes(32), keyVersion: 1 },
    cronSecret: "super-secret-cron-token-1234",
    initialLookbackDays: 90,
    internalScheduler: false,
  };
  const store = createInMemoryStore();
  const logger = createLogger(() => {});
  const service = createGmailSyncService({ config, store, logger });
  const handler = createRequestHandler({
    config,
    service,
    logger,
    verifyIdToken: async token => {
      if (token === "owner-token") return { uid: "u1", email: "owner@example.com", email_verified: true };
      if (token === "other-token") return { uid: "u2", email: "other@example.com", email_verified: true };
      throw new Error("bad token");
    },
  });

  // Missing token -> 401
  const r1 = await invoke(handler, { url: "/api/gmail/status" });
  assert.equal(r1.statusCode, 401);

  // Non-allowlisted user -> 403
  const r2 = await invoke(handler, {
    url: "/api/gmail/status",
    headers: { authorization: "Bearer other-token", origin: "https://example.github.io" },
  });
  assert.equal(r2.statusCode, 403);
  assert.equal(r2.headers["Access-Control-Allow-Origin"], "https://example.github.io");

  // Unknown origin gets no CORS header
  const r3 = await invoke(handler, {
    url: "/api/gmail/status",
    headers: { authorization: "Bearer owner-token", origin: "https://evil.example" },
  });
  assert.equal(r3.statusCode, 200);
  assert.equal(r3.headers["Access-Control-Allow-Origin"], undefined);

  // Cron requires exact constant-time secret
  const r4 = await invoke(handler, { method: "POST", url: "/api/gmail/cron/sync", headers: { "x-cron-secret": "wrong" } });
  assert.equal(r4.statusCode, 401);
  const r5 = await invoke(handler, { method: "POST", url: "/api/gmail/cron/sync", headers: { "x-cron-secret": config.cronSecret } });
  assert.equal(r5.statusCode, 200);
  assert.deepEqual(JSON.parse(r5.body), { ran: 0, results: [] });

  // OAuth callback cancellation redirects safely
  const r6 = await invoke(handler, { url: "/api/gmail/oauth/callback?error=access_denied" });
  assert.equal(r6.statusCode, 302);
  assert.equal(r6.headers.Location, "https://example.github.io/WealthTracker/?gmail=cancelled");
});
