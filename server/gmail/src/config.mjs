import { parseEncryptionKey } from "./crypto.mjs";

export const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const ALLOWED_SCHEDULE_MINUTES = Object.freeze([60, 360, 720, 1440, 10080]);
export const DEFAULT_LOOKBACK_DAYS = 90;

export function normalizeEmail(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function isValidEmail(value) {
  const email = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 320;
}

export function loadConfig(env = process.env) {
  const allowedEmail = normalizeEmail(env.GMAIL_ALLOWED_EMAIL);
  if (!isValidEmail(allowedEmail)) {
    throw new Error("GMAIL_ALLOWED_EMAIL must be a valid single email address.");
  }

  const clientId = String(env.GMAIL_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = String(env.GMAIL_OAUTH_CLIENT_SECRET || "").trim();
  const redirectUri = String(env.GMAIL_OAUTH_REDIRECT_URI || "").trim();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error("GMAIL_OAUTH_CLIENT_ID, GMAIL_OAUTH_CLIENT_SECRET, and GMAIL_OAUTH_REDIRECT_URI are required.");
  }

  const encryptionKey = parseEncryptionKey(env.GMAIL_TOKEN_ENCRYPTION_KEY);
  const keyVersion = Number.parseInt(String(env.GMAIL_TOKEN_KEY_VERSION || "1"), 10);
  if (!Number.isSafeInteger(keyVersion) || keyVersion < 1) {
    throw new Error("GMAIL_TOKEN_KEY_VERSION must be a positive integer.");
  }

  const cronSecret = String(env.GMAIL_CRON_SECRET || "").trim();
  if (cronSecret.length < 16) {
    throw new Error("GMAIL_CRON_SECRET must be at least 16 characters.");
  }

  const allowedOrigin = String(env.ALLOWED_ORIGIN || "https://katboykarthi.github.io").trim().replace(/\/+$/, "");
  const appRedirectUrl = String(env.APP_REDIRECT_URL || `${allowedOrigin}/WealthTracker/`).trim();
  const projectId = String(env.FIREBASE_PROJECT_ID || "").trim();
  const lookbackRaw = Number.parseInt(String(env.GMAIL_INITIAL_LOOKBACK_DAYS || DEFAULT_LOOKBACK_DAYS), 10);
  const initialLookbackDays = Number.isSafeInteger(lookbackRaw) && lookbackRaw >= 1 && lookbackRaw <= 365
    ? lookbackRaw
    : DEFAULT_LOOKBACK_DAYS;
  const portRaw = Number.parseInt(String(env.PORT || "8787"), 10);
  const port = Number.isSafeInteger(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 8787;

  return {
    port,
    allowedEmail,
    allowedOrigin,
    appRedirectUrl,
    projectId,
    oauth: {
      clientId,
      clientSecret,
      redirectUri,
      scope: GMAIL_READONLY_SCOPE,
    },
    encryption: {
      key: encryptionKey,
      keyVersion,
    },
    cronSecret,
    initialLookbackDays,
    internalScheduler: String(env.GMAIL_INTERNAL_SCHEDULER || "false").toLowerCase() === "true",
  };
}
