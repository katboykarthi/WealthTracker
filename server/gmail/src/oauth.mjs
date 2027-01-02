import { GMAIL_READONLY_SCOPE, normalizeEmail } from "./config.mjs";
import { MailSourceError, TokenRevokedError } from "./mailSource/interface.mjs";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export function buildAuthorizationUrl({ clientId, redirectUri, state, loginHint }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_READONLY_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state,
  });
  if (loginHint) params.set("login_hint", normalizeEmail(loginHint));
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeAuthCode({
  code,
  clientId,
  clientSecret,
  redirectUri,
  fetchImpl = globalThis.fetch,
}) {
  const body = new URLSearchParams({
    code: String(code),
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new MailSourceError("oauth_exchange_failed", "Could not exchange OAuth authorization code.");
  }
  const tokens = await res.json();
  const grantedScopes = String(tokens.scope || "").split(/\s+/).filter(Boolean);
  if (!grantedScopes.includes(GMAIL_READONLY_SCOPE)) {
    throw new MailSourceError("oauth_scope_missing", "The gmail.readonly scope was not granted.");
  }
  // Enforce read-only least privilege: reject unexpected broader Gmail scopes.
  const hasBroaderGmailScope = grantedScopes.some(
    scope => scope.startsWith("https://www.googleapis.com/auth/gmail.") && scope !== GMAIL_READONLY_SCOPE
  );
  if (hasBroaderGmailScope || grantedScopes.includes("https://mail.google.com/")) {
    throw new MailSourceError("oauth_scope_excessive", "Only gmail.readonly scope is permitted.");
  }
  return {
    accessToken: String(tokens.access_token || ""),
    refreshToken: tokens.refresh_token ? String(tokens.refresh_token) : null,
    expiresIn: Number.isSafeInteger(tokens.expires_in) ? tokens.expires_in : 3600,
    scopes: grantedScopes,
  };
}

export async function refreshAccessToken({
  refreshToken,
  clientId,
  clientSecret,
  fetchImpl = globalThis.fetch,
}) {
  const body = new URLSearchParams({
    refresh_token: String(refreshToken),
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
  const res = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    let errCode = "";
    try {
      const data = await res.json();
      errCode = String(data?.error || "");
    } catch {
      errCode = "";
    }
    if (res.status === 400 && errCode === "invalid_grant") {
      throw new TokenRevokedError("OAuth refresh token expired or revoked.");
    }
    if (res.status === 401) {
      throw new TokenRevokedError();
    }
    throw new MailSourceError("oauth_refresh_failed", "Could not refresh Gmail access token.");
  }
  const tokens = await res.json();
  if (!tokens.access_token) {
    throw new MailSourceError("oauth_refresh_failed", "Missing access token in refresh response.");
  }
  return {
    accessToken: String(tokens.access_token),
    expiresIn: Number.isSafeInteger(tokens.expires_in) ? tokens.expires_in : 3600,
  };
}

export async function revokeOAuthToken(token, { fetchImpl = globalThis.fetch } = {}) {
  if (!token) return false;
  const body = new URLSearchParams({ token: String(token) });
  try {
    const res = await fetchImpl(REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchVerifiedGoogleAccount(accessToken, { fetchImpl = globalThis.fetch } = {}) {
  const res = await fetchImpl(USERINFO_URL, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new MailSourceError("oauth_userinfo_failed", "Could not verify the connected Google account.");
  }
  const info = await res.json();
  return {
    sub: String(info.sub || ""),
    email: normalizeEmail(info.email),
    emailVerified: info.email_verified === true,
  };
}
