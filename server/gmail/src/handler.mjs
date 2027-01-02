import { normalizeEmail } from "./config.mjs";
import { timingSafeEqualString } from "./crypto.mjs";
import { MailSourceError } from "./mailSource/interface.mjs";

function sendJson(res, statusCode, body, corsOrigin) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...(corsOrigin ? { "Access-Control-Allow-Origin": corsOrigin, Vary: "Origin" } : {}),
  });
  res.end(payload);
}

function sendRedirect(res, location) {
  res.writeHead(302, {
    Location: location,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
  res.end();
}

async function readJsonBody(req, maxBytes = 16 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new MailSourceError("payload_too_large", "Request body too large.");
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw new MailSourceError("invalid_json", "Invalid JSON body.");
  }
}

function statusForError(err) {
  if (!(err instanceof MailSourceError)) {
    if (err?.code === "not_found") return 404;
    if (err?.code === "already_reviewed") return 409;
    return 500;
  }
  switch (err.code) {
    case "email_not_allowed":
    case "email_unverified":
    case "oauth_scope_excessive":
    case "oauth_scope_missing":
      return 403;
    case "needs_reconnect":
    case "oauth_invalid_state":
      return 401;
    case "sync_in_progress":
    case "not_connected":
    case "already_reviewed":
      return 409;
    case "not_found":
      return 404;
    case "invalid_schedule":
    case "confirmation_required":
    case "invalid_json":
    case "oauth_invalid_callback":
    case "invalid_candidate":
      return 400;
    case "payload_too_large":
      return 413;
    case "gmail_rate_limited":
      return 429;
    default:
      return 502;
  }
}

/**
 * Platform-portable Node.js HTTP request handler for Phase 1 & Phase 2 Gmail endpoints.
 */
export function createRequestHandler({ config, service, reviewService = null, verifyIdToken, logger }) {
  return async function handleRequest(req, res) {
    const reqOrigin = String(req.headers?.origin || "");
    const allowLocalDev = /^http:\/\/localhost:\d+$/.test(reqOrigin);
    const corsOrigin = reqOrigin === config.allowedOrigin || allowLocalDev ? reqOrigin : null;

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        ...(corsOrigin ? { "Access-Control-Allow-Origin": corsOrigin, Vary: "Origin" } : {}),
        "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Max-Age": "600",
      });
      res.end();
      return;
    }

    const url = new URL(req.url || "/", `http://${req.headers?.host || "localhost"}`);
    const path = url.pathname;

    try {
      if (req.method === "GET" && path === "/healthz") {
        sendJson(res, 200, { ok: true, service: "wealthtracker-gmail-sync" }, corsOrigin);
        return;
      }

      // OAuth callback (browser redirect from Google; verified via server-stored CSRF state).
      if (req.method === "GET" && path === "/api/gmail/oauth/callback") {
        const oauthError = url.searchParams.get("error");
        const redirectTarget = new URL(config.appRedirectUrl);
        if (oauthError) {
          redirectTarget.searchParams.set("gmail", "cancelled");
          sendRedirect(res, redirectTarget.toString());
          return;
        }
        try {
          await service.completeOAuth({
            code: url.searchParams.get("code"),
            state: url.searchParams.get("state"),
          });
          redirectTarget.searchParams.set("gmail", "connected");
        } catch (err) {
          const code = err instanceof MailSourceError ? err.code : "oauth_failed";
          redirectTarget.searchParams.set("gmail", "error");
          redirectTarget.searchParams.set("code", code);
        }
        sendRedirect(res, redirectTarget.toString());
        return;
      }

      // External scheduler endpoint (free-tier cron trigger, constant-time secret check).
      if (req.method === "POST" && path === "/api/gmail/cron/sync") {
        const provided = String(req.headers?.["x-cron-secret"] || "");
        if (!timingSafeEqualString(provided, config.cronSecret)) {
          sendJson(res, 401, { error: "unauthorized" }, null);
          return;
        }
        const results = await service.runScheduledSyncs();
        sendJson(res, 200, { ran: results.length, results }, null);
        return;
      }

      // All user-scoped endpoints require a verified Firebase ID token matching the allowlisted email.
      const authHeader = String(req.headers?.authorization || "");
      if (!authHeader.startsWith("Bearer ")) {
        sendJson(res, 401, { error: "missing_auth" }, corsOrigin);
        return;
      }
      const idToken = authHeader.slice(7).trim();
      let decoded;
      try {
        decoded = await verifyIdToken(idToken);
      } catch {
        sendJson(res, 401, { error: "invalid_auth" }, corsOrigin);
        return;
      }
      if (!decoded?.uid || decoded.email_verified !== true || normalizeEmail(decoded.email) !== config.allowedEmail) {
        logger.warn({ event: "api_rejected_user", status: "denied", code: "email_not_allowed" });
        sendJson(res, 403, { error: "email_not_allowed" }, corsOrigin);
        return;
      }
      const uid = String(decoded.uid);

      if (req.method === "GET" && path === "/api/gmail/status") {
        const status = await service.getStatus({ uid });
        sendJson(res, 200, status, corsOrigin);
        return;
      }

      if (req.method === "POST" && path === "/api/gmail/oauth/start") {
        const result = await service.startOAuth({
          uid,
          email: decoded.email,
          emailVerified: decoded.email_verified,
        });
        sendJson(res, 200, result, corsOrigin);
        return;
      }

      if (req.method === "POST" && path === "/api/gmail/sync") {
        const result = await service.syncNow({ uid, trigger: "manual" });
        sendJson(res, 200, result, corsOrigin);
        return;
      }

      if (req.method === "PUT" && path === "/api/gmail/schedule") {
        const body = await readJsonBody(req);
        const schedule = await service.updateSchedule({
          uid,
          enabled: body.enabled,
          frequencyMinutes: body.frequencyMinutes,
        });
        sendJson(res, 200, { schedule }, corsOrigin);
        return;
      }

      if (req.method === "POST" && path === "/api/gmail/disconnect") {
        const body = await readJsonBody(req);
        const result = await service.disconnect({ uid, confirmed: body.confirmed === true });
        sendJson(res, 200, result, corsOrigin);
        return;
      }

      if (reviewService) {
        if (req.method === "GET" && path === "/api/gmail/candidates") {
          const data = await reviewService.listCandidates({ uid });
          sendJson(res, 200, data, corsOrigin);
          return;
        }
        const actionMatch = /^\/api\/gmail\/candidates\/([a-zA-Z0-9_-]{1,64})\/(approve|reject|resolve-duplicate)$/.exec(path);
        if (req.method === "POST" && actionMatch) {
          const [, candidateId, action] = actionMatch;
          const body = await readJsonBody(req);
          if (action === "approve") {
            const candidate = await reviewService.approveCandidate({ uid, candidateId, edits: body });
            sendJson(res, 200, { candidate }, corsOrigin);
          } else if (action === "reject") {
            const candidate = await reviewService.rejectCandidate({ uid, candidateId });
            sendJson(res, 200, { candidate }, corsOrigin);
          } else {
            const candidate = await reviewService.resolveDuplicate({ uid, candidateId });
            sendJson(res, 200, { candidate }, corsOrigin);
          }
          return;
        }
      }

      sendJson(res, 404, { error: "not_found" }, corsOrigin);
    } catch (err) {
      const status = statusForError(err);
      const code = err instanceof MailSourceError ? err.code : (err?.code === "not_found" || err?.code === "already_reviewed" ? err.code : "internal_error");
      if (status >= 500) logger.error({ event: "request_error", status: "error", code });
      sendJson(res, status, { error: code }, corsOrigin);
    }
  };
}
